import { z } from "zod";
import { ImmichApiError } from "@/lib/immich/client";
import {
  discardDuplicateAsset,
  getDuplicateGroupCards,
} from "@/lib/immich/duplicates";

const discardSchema = z
  .object({
    assetId: z.string().uuid(),
    keepAssetId: z.string().uuid(),
  })
  .refine((body) => body.assetId !== body.keepAssetId, {
    message: "The kept photo and the deleted file must be different.",
  });

function errorResponse(e: unknown, fallback: string) {
  const message = e instanceof Error ? e.message : fallback;
  const status =
    e instanceof ImmichApiError
      ? e.status
      : e && typeof e === "object" && "status" in e
        ? Number((e as { status: number }).status)
        : 500;
  return Response.json({ error: message }, { status: status || 500 });
}

export async function GET() {
  try {
    const groups = await getDuplicateGroupCards();
    return Response.json(groups);
  } catch (e) {
    return errorResponse(e, "Failed to load duplicate groups.");
  }
}

export async function POST(request: Request) {
  try {
    const json: unknown = await request.json();
    const parsed = discardSchema.safeParse(json);
    if (!parsed.success) {
      return Response.json({ error: "Invalid body" }, { status: 400 });
    }
    const result = await discardDuplicateAsset(
      parsed.data.assetId,
      parsed.data.keepAssetId,
    );
    return Response.json(result);
  } catch (e) {
    return errorResponse(e, "Failed to remove the duplicate.");
  }
}
