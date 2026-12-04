import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { loadPostcardTranscripts } from "@/lib/gramps/postcard-transcripts";

const bodySchema = z.object({
  pairIds: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/))
    .max(500),
});

export async function POST(request: Request) {
  try {
    requireGrampsEnv();
    const body = bodySchema.parse(await request.json());
    const transcripts = await loadPostcardTranscripts(body.pairIds);
    return NextResponse.json({ transcripts });
  } catch (error) {
    return grampsError(error);
  }
}
