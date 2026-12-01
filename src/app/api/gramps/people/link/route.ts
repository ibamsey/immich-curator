import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { linkExisting } from "@/lib/gramps/service";

const bodySchema = z.object({
  immichPersonId: z.string().uuid(),
  grampsHandle: z.string().min(1),
  assetId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    return NextResponse.json(await linkExisting(body));
  } catch (error) {
    return grampsError(error);
  }
}
