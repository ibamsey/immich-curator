import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { attachPersonMedia } from "@/lib/gramps/service";

const bodySchema = z.object({
  immichPersonId: z.string().uuid(),
  assetIds: z.array(z.string().uuid()).min(1).max(500),
});

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    await attachPersonMedia(body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return grampsError(error);
  }
}
