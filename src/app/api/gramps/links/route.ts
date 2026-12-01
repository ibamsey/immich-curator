import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { personGrampsStatus } from "@/lib/gramps/service";

const querySchema = z.object({
  immichPersonId: z.string().uuid(),
});

export async function GET(request: Request) {
  try {
    requireGrampsEnv();
    const url = new URL(request.url);
    const query = querySchema.parse({
      immichPersonId: url.searchParams.get("immichPersonId"),
    });
    return NextResponse.json(await personGrampsStatus(query.immichPersonId));
  } catch (error) {
    return grampsError(error);
  }
}
