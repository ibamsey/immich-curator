import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { createFromImmich } from "@/lib/gramps/service";
import { getPerson } from "@/lib/immich/people";

const bodySchema = z.object({
  immichPersonId: z.string().uuid(),
  assetId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    const person = await getPerson(body.immichPersonId);
    const status = await createFromImmich({
      immichPersonId: body.immichPersonId,
      name: person.name || "Unnamed",
      assetId: body.assetId,
    });
    return NextResponse.json(status);
  } catch (error) {
    return grampsError(error);
  }
}
