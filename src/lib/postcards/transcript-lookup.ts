import "server-only";
import { z } from "zod";
import { ImmichApiError } from "@/lib/immich/client";
import { getAsset } from "@/lib/immich/assets";
import { parsePostcardFileName } from "@/lib/assets/postcard-pair";
import { loadPostcardTranscripts } from "@/lib/gramps/postcard-transcripts";
import { listAttemptsForPairs, type AttemptDetail } from "@/lib/postcards/store";
import {
  countsAsTranscription,
  type TranscriptSections,
} from "@/lib/postcards/sections";

const PAIR_ID = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/;
const ASSET_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_IDS = 100;

export const postcardTranscriptInputSchema = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1)
    .max(MAX_IDS)
    .describe(
      "Immich asset ids of either postcard side, or pair ids YYYY-MM-DD_HH-mm-ss",
    ),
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

export const postcardTranscriptCardSchema = z.object({
  id: z.string(),
  pairId: z.string().nullable(),
  transcribed: z.boolean(),
  sections: sectionsSchema.nullable(),
  error: z.string().nullable(),
});

export const postcardTranscriptResultSchema = z.object({
  cards: z.array(postcardTranscriptCardSchema),
});

export type PostcardTranscriptInput = z.infer<typeof postcardTranscriptInputSchema>;
export type PostcardTranscriptCard = z.infer<typeof postcardTranscriptCardSchema>;
export type PostcardTranscriptResult = z.infer<typeof postcardTranscriptResultSchema>;

export class PostcardTranscriptInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PostcardTranscriptInputError";
  }
}

type NamedAsset = { originalFileName: string };

export type ResolvedPostcard = {
  id: string;
  pairId: string | null;
  error: string | null;
};

/** Map asset ids and pair ids onto postcard pair ids, in the caller's order. */
export async function resolvePostcardIds(
  ids: readonly string[],
  loadAsset: (assetId: string) => Promise<NamedAsset | null>,
): Promise<ResolvedPostcard[]> {
  const assetIds = [...new Set(ids.filter((id) => ASSET_ID.test(id)))];
  const assets = new Map<string, NamedAsset | null>();
  await Promise.all(
    assetIds.map(async (assetId) => {
      assets.set(assetId, await loadAsset(assetId));
    }),
  );
  return ids.map((id) => {
    if (PAIR_ID.test(id)) return { id, pairId: id, error: null };
    if (!ASSET_ID.test(id)) {
      return {
        id,
        pairId: null,
        error:
          "Unrecognised id. Pass an Immich asset UUID or a pair id YYYY-MM-DD_HH-mm-ss.",
      };
    }
    const asset = assets.get(id);
    if (!asset) return { id, pairId: null, error: "Asset not found." };
    const parsed = parsePostcardFileName(asset.originalFileName);
    if (!parsed) return { id, pairId: null, error: "Not a postcard scan." };
    return { id, pairId: parsed.stamp, error: null };
  });
}

export type TranscriptLookupDeps = {
  loadAsset: (assetId: string) => Promise<NamedAsset | null>;
  loadTranscripts: (
    pairIds: readonly string[],
  ) => Promise<Record<string, TranscriptSections>>;
  loadAttempts: (pairIds: readonly string[]) => Promise<AttemptDetail[]>;
};

function latestAttemptSections(
  rows: readonly AttemptDetail[],
  pairId: string,
): TranscriptSections | null {
  const withSections = rows
    .filter((row) => row.pairId === pairId && row.sections)
    .sort((a, b) => a.attempt - b.attempt);
  return withSections.at(-1)?.sections ?? null;
}

/**
 * Transcript fields for postcards, and whether each card counts as transcribed.
 * A stored Gramps note wins. A completed attempt supplies the fields when no
 * note has been written yet.
 */
export async function lookupPostcardTranscripts(
  ids: readonly string[],
  deps: TranscriptLookupDeps,
): Promise<PostcardTranscriptResult> {
  if (ids.length === 0) {
    throw new PostcardTranscriptInputError("Pass at least one id.");
  }
  if (ids.length > MAX_IDS) {
    throw new PostcardTranscriptInputError(`Pass at most ${MAX_IDS} ids.`);
  }

  const pending = await resolvePostcardIds(ids, deps.loadAsset);

  const pairIds = [
    ...new Set(
      pending.flatMap((card) => (card.pairId ? [card.pairId] : [])),
    ),
  ];
  const [transcripts, attempts] =
    pairIds.length === 0
      ? [{} as Record<string, TranscriptSections>, [] as AttemptDetail[]]
      : await Promise.all([
          deps.loadTranscripts(pairIds),
          deps.loadAttempts(pairIds),
        ]);

  return {
    cards: pending.map((card) => {
      if (!card.pairId) {
        return {
          id: card.id,
          pairId: null,
          transcribed: false,
          sections: null,
          error: card.error,
        };
      }
      const sections =
        transcripts[card.pairId] ??
        latestAttemptSections(attempts, card.pairId);
      return {
        id: card.id,
        pairId: card.pairId,
        transcribed: sections ? countsAsTranscription(sections) : false,
        sections,
        error: null,
      };
    }),
  };
}

/** Live asset lookup. A missing asset is null; other Immich errors propagate. */
export async function loadPostcardAsset(
  assetId: string,
): Promise<NamedAsset | null> {
  try {
    const asset = await getAsset(assetId);
    return { originalFileName: asset.originalFileName };
  } catch (error) {
    if (error instanceof ImmichApiError && error.status === 404) return null;
    throw error;
  }
}

/** Live lookup used by the MCP tool. */
export async function getPostcardTranscripts(
  ids: readonly string[],
): Promise<PostcardTranscriptResult> {
  return lookupPostcardTranscripts(ids, {
    loadAsset: loadPostcardAsset,
    loadTranscripts: loadPostcardTranscripts,
    loadAttempts: listAttemptsForPairs,
  });
}
