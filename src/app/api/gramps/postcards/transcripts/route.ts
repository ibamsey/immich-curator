import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { MissingTranscriptError, updatePostcardTranscript } from "@/lib/gramps/postcards";
import { loadPostcardTranscripts } from "@/lib/gramps/postcard-transcripts";

const pairIdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/);

const bodySchema = z.object({
  pairIds: z.array(pairIdSchema).max(500),
});

const sectionsSchema = z.object({
  message: z.string(),
  attribution: z.string(),
  address: z.string(),
  other: z.string(),
  postmark: z.string(),
  location: z.string(),
  stamp: z.string(),
  postingDate: z.string(),
  dateBasis: z.string(),
  reviewNotes: z.string(),
});

const updateSchema = z.object({
  pairId: pairIdSchema,
  sections: sectionsSchema,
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

export async function PUT(request: Request) {
  try {
    requireGrampsEnv();
    const body = updateSchema.parse(await request.json());
    const sections = await updatePostcardTranscript({
      pairId: body.pairId,
      sections: body.sections,
      isoDate: new Date().toISOString().slice(0, 10),
    });
    return NextResponse.json({ sections });
  } catch (error) {
    if (error instanceof MissingTranscriptError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    return grampsError(error);
  }
}
