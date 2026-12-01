import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { detachPersonMedia } from "@/lib/gramps/service";

const bodySchema = z.object({
  immichPersonId: z.string().uuid(),
  assetId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    await detachPersonMedia(body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return grampsError(error);
  }
}
