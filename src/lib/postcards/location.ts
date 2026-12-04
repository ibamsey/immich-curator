import "server-only";
import { z } from "zod";
import { sectionHasText } from "@/lib/postcards/sections";
import {
  getPostcardTranscripts,
  lookupPostcardTranscripts,
  postcardTranscriptInputSchema,
  type PostcardTranscriptCard,
  type TranscriptLookupDeps,
} from "@/lib/postcards/transcript-lookup";
import {
  applyPostcardTranscriptUpdate,
  savePostcardTranscript,
  type TranscriptUpdateDeps,
} from "@/lib/postcards/transcript-update";

export const postcardLocationInputSchema = postcardTranscriptInputSchema;

export const updatePostcardLocationInputSchema = z.object({
  id: z
    .string()
    .min(1)
    .describe(
      "Immich asset id of either postcard side, or a pair id YYYY-MM-DD_HH-mm-ss",
    ),
  location: z
    .string()
    .describe(
      "Where the card was sent from, as written. A blank value is stored as Not present.",
    ),
});

export const postcardLocationCardSchema = z.object({
  id: z.string(),
  pairId: z.string().nullable(),
  location: z.string().nullable(),
  known: z.boolean(),
  error: z.string().nullable(),
});

export const postcardLocationResultSchema = z.object({
  cards: z.array(postcardLocationCardSchema),
});

export type PostcardLocationCard = z.infer<typeof postcardLocationCardSchema>;
export type PostcardLocationResult = z.infer<typeof postcardLocationResultSchema>;
export type UpdatePostcardLocationInput = z.infer<
  typeof updatePostcardLocationInputSchema
>;

function toLocationCard(card: PostcardTranscriptCard): PostcardLocationCard {
  const location = card.sections?.location ?? null;
  return {
    id: card.id,
    pairId: card.pairId,
    location,
    known: location !== null && sectionHasText(location),
    error: card.error,
  };
}

/** Where each card was sent from. The address it was sent to is not this field. */
export async function lookupPostcardLocations(
  ids: readonly string[],
  deps: TranscriptLookupDeps,
): Promise<PostcardLocationResult> {
  const result = await lookupPostcardTranscripts(ids, deps);
  return { cards: result.cards.map(toLocationCard) };
}

/** Replace the sent-from place on a stored transcript. Other sections stay. */
export async function applyPostcardLocationUpdate(
  input: UpdatePostcardLocationInput,
  deps: TranscriptUpdateDeps,
): Promise<PostcardLocationCard> {
  const card = await applyPostcardTranscriptUpdate(
    { id: input.id, location: input.location },
    deps,
  );
  return toLocationCard(card);
}

export async function getPostcardLocations(
  ids: readonly string[],
): Promise<PostcardLocationResult> {
  const result = await getPostcardTranscripts(ids);
  return { cards: result.cards.map(toLocationCard) };
}

export async function savePostcardLocation(
  input: UpdatePostcardLocationInput,
): Promise<PostcardLocationCard> {
  const card = await savePostcardTranscript({
    id: input.id,
    location: input.location,
  });
  return toLocationCard(card);
}
