import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { disconnect, unlinkPerson } from "@/lib/gramps/service";

const bodySchema = z.object({
  immichPersonId: z.string().uuid(),
  assetId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    if (body.assetId) await disconnect({ immichPersonId: body.immichPersonId, assetId: body.assetId });
    else await unlinkPerson(body.immichPersonId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return grampsError(error);
  }
}
