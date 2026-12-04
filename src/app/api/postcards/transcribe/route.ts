import { z } from "zod";
import { requireOpenAiKey } from "@/lib/postcards/openai";
import {
  DEFAULT_MODEL,
  jsonlFromLines,
  previewPostcardSelection,
  requestLines,
  submitBatch,
  submitSyncCard,
} from "@/lib/postcards/submit-run";

export const maxDuration = 120;

const bodySchema = z
  .object({
    assetIds: z.array(z.string().uuid()).min(1).max(200),
    mode: z.enum(["preview", "batch", "sync"]),
  })
  .refine((body) => body.mode !== "sync" || body.assetIds.length === 1, {
    message: "Sync accepts one card",
  });

function errorResponse(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  const status =
    error && typeof error === "object" && "status" in error
      ? Number((error as { status: number }).status)
      : 500;
  return Response.json({ error: message }, { status: status || 500 });
}

export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: "Invalid body" }, { status: 400 });
    }
    const { assetIds, mode } = parsed.data;
    const partition = await previewPostcardSelection(assetIds);
    if (mode === "preview") return Response.json(partition);

    requireOpenAiKey();
    if (mode === "batch") {
      if (partition.eligible.length === 0) {
        return Response.json({ ...partition, batchId: null, submitted: 0 });
      }
      const lines = await requestLines(partition.eligible, DEFAULT_MODEL);
      const batchId = await submitBatch(
        partition.eligible,
        jsonlFromLines(lines),
        DEFAULT_MODEL,
      );
      return Response.json({
        ...partition,
        batchId,
        submitted: partition.eligible.length,
      });
    }

    const card = partition.eligible[0];
    if (!card) {
      return Response.json({ ...partition, stored: false });
    }
    const outcome = await submitSyncCard(
      card,
      DEFAULT_MODEL,
      new Date().toISOString().slice(0, 10),
    );
    return Response.json({ ...partition, ...outcome });
  } catch (error) {
    return errorResponse(error, "Could not transcribe the selection");
  }
}
