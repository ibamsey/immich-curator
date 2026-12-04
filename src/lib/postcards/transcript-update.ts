import "server-only";
import { z } from "zod";
import { updatePostcardTranscript } from "@/lib/gramps/postcards";
import { loadPostcardTranscripts } from "@/lib/gramps/postcard-transcripts";
import {
  canonicalSections,
  countsAsTranscription,
  TRANSCRIPT_FIELD_LABELS,
  type TranscriptSections,
} from "@/lib/postcards/sections";
import {
  loadPostcardAsset,
  PostcardTranscriptInputError,
  postcardTranscriptCardSchema,
  resolvePostcardIds,
  type PostcardTranscriptCard,
} from "@/lib/postcards/transcript-lookup";

const sectionField = (label: string) =>
  z
    .string()
    .optional()
    .describe(`Replaces ${label}. Omit it to leave that section unchanged.`);

export const updatePostcardTranscriptInputSchema = z.object({
  id: z
    .string()
    .min(1)
    .describe("Immich asset id of either postcard side, or a pair id YYYY-MM-DD_HH-mm-ss"),
  message: sectionField("Message"),
  attribution: sectionField("Attribution, one name per line"),
  address: sectionField("Address"),
  other: sectionField("Other handwriting"),
  postmark: sectionField("Postmark"),
  location: sectionField("Location, where the card was sent from"),
  stamp: sectionField("Stamp"),
  postingDate: sectionField("Posting date"),
  dateBasis: sectionField("Date basis"),
  reviewNotes: sectionField("Review notes"),
});

export const updatePostcardTranscriptResultSchema = postcardTranscriptCardSchema;

export type UpdatePostcardTranscriptInput = z.infer<
  typeof updatePostcardTranscriptInputSchema
>;

export type TranscriptUpdateDeps = {
  loadAsset: (assetId: string) => Promise<{ originalFileName: string } | null>;
  loadTranscripts: (
    pairIds: readonly string[],
  ) => Promise<Record<string, TranscriptSections>>;
  save: (pairId: string, sections: TranscriptSections) => Promise<TranscriptSections>;
};

function fieldsToChange(
  input: UpdatePostcardTranscriptInput,
): Partial<TranscriptSections> {
  const fields: Partial<TranscriptSections> = {};
  for (const field of TRANSCRIPT_FIELD_LABELS) {
    const value = input[field.key];
    if (value !== undefined) fields[field.key] = value;
  }
  return fields;
}

function unchanged(card: {
  id: string;
  pairId: string | null;
  error: string;
}): PostcardTranscriptCard {
  return {
    id: card.id,
    pairId: card.pairId,
    transcribed: false,
    sections: null,
    error: card.error,
  };
}

/**
 * Replace named sections on the stored Gramps note. Omitted sections stay.
 * A blank section is stored as `Not present`. This does not create a note.
 */
export async function applyPostcardTranscriptUpdate(
  input: UpdatePostcardTranscriptInput,
  deps: TranscriptUpdateDeps,
): Promise<PostcardTranscriptCard> {
  const fields = fieldsToChange(input);
  if (Object.keys(fields).length === 0) {
    throw new PostcardTranscriptInputError(
      "Name at least one section to change.",
    );
  }
  const [resolved] = await resolvePostcardIds([input.id], deps.loadAsset);
  if (!resolved?.pairId) {
    return unchanged({
      id: input.id,
      pairId: null,
      error: resolved?.error ?? "Unrecognised id.",
    });
  }
  const transcripts = await deps.loadTranscripts([resolved.pairId]);
  const current = transcripts[resolved.pairId];
  if (!current) {
    return unchanged({
      id: input.id,
      pairId: resolved.pairId,
      error: `No transcript is stored for ${resolved.pairId}.`,
    });
  }
  const stored = await deps.save(
    resolved.pairId,
    canonicalSections({ ...current, ...fields }),
  );
  return {
    id: input.id,
    pairId: resolved.pairId,
    transcribed: countsAsTranscription(stored),
    sections: stored,
    error: null,
  };
}

/** Live curator save used by the MCP tool. */
export async function savePostcardTranscript(
  input: UpdatePostcardTranscriptInput,
): Promise<PostcardTranscriptCard> {
  return applyPostcardTranscriptUpdate(input, {
    loadAsset: loadPostcardAsset,
    loadTranscripts: loadPostcardTranscripts,
    save: (pairId, sections) =>
      updatePostcardTranscript({
        pairId,
        sections,
        isoDate: new Date().toISOString().slice(0, 10),
      }),
  });
}
