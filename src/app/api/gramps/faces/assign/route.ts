import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { assignFace } from "@/lib/gramps/service";
import { invalidateSharedPeopleIndex } from "@/lib/immich/shared-people-index";

const bodySchema = z
  .object({
    faceId: z.string().min(1),
    assetId: z.string().uuid(),
    immichPersonId: z.string().uuid().optional(),
    grampsHandle: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
  })
  .refine((body) => body.immichPersonId || body.grampsHandle || body.name, {
    message: "A person or a name is required",
  });

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    const person = await assignFace(body);
    invalidateSharedPeopleIndex();
    return NextResponse.json(person);
  } catch (error) {
    return grampsError(error);
  }
}
