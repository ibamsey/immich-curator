import { parsePostcardFileName, postcardMateFileName } from "@/lib/assets/postcard-pair";
import { nextAttempt, requestId, type AttemptStatus } from "@/lib/postcards/attempts";
import {
  countsAsTranscription,
  type TranscriptSections,
} from "@/lib/postcards/sections";

export type SelectionAsset = {
  id: string;
  originalFileName: string;
};

export type SelectionAttempt = {
  pairId: string;
  attempt: number;
  status: AttemptStatus;
};

export type EligiblePostcard = {
  pairId: string;
  assetId: string;
  attempt: number;
  requestId: string;
};

export type PostcardPartition = {
  eligible: EligiblePostcard[];
  skippedTranscribed: string[];
  skippedSubmitted: string[];
  skippedNotPostcard: number;
  skippedUnresolved: number;
};

const EMPTY_SECTIONS: TranscriptSections = {
  message: "Not present",
  attribution: "Not present",
  address: "Not present",
  other: "Not present",
  postmark: "Not present",
  location: "Not present",
  stamp: "Not present",
  postingDate: "unknown",
  dateBasis: "Not present",
  reviewNotes: "Not present",
};

function sectionText(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/** True when stored sections, including a partial object, count as a transcription. */
export function sectionsCountAsTranscription(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<TranscriptSections>;
  return countsAsTranscription({
    message: sectionText(row.message, EMPTY_SECTIONS.message),
    attribution: sectionText(row.attribution, EMPTY_SECTIONS.attribution),
    address: sectionText(row.address, EMPTY_SECTIONS.address),
    other: sectionText(row.other, EMPTY_SECTIONS.other),
    postmark: sectionText(row.postmark, EMPTY_SECTIONS.postmark),
    location: sectionText(row.location, EMPTY_SECTIONS.location),
    stamp: sectionText(row.stamp, EMPTY_SECTIONS.stamp),
    postingDate: sectionText(row.postingDate, EMPTY_SECTIONS.postingDate),
    dateBasis: sectionText(row.dateBasis, EMPTY_SECTIONS.dateBasis),
    reviewNotes: sectionText(row.reviewNotes, EMPTY_SECTIONS.reviewNotes),
  });
}

/** Pair ids that already have a transcript in Gramps or on an attempt row. */
export function collectTranscribedPairIds(
  transcripts: Record<string, TranscriptSections | null | undefined>,
  attempts: readonly { pairId: string; sections: unknown }[],
): Set<string> {
  const ids = new Set<string>();
  for (const [pairId, sections] of Object.entries(transcripts)) {
    if (sections && countsAsTranscription(sections)) ids.add(pairId);
  }
  for (const attempt of attempts) {
    if (sectionsCountAsTranscription(attempt.sections)) ids.add(attempt.pairId);
  }
  return ids;
}

/**
 * Split a multi-select into cards that can be sent and cards that cannot.
 * A picture tile is sent as its writing side. A transcribed card and an
 * in-flight submission are left out. A failed or empty attempt stays eligible.
 */
export function partitionPostcardSelection(input: {
  selectedIds: readonly string[];
  assets: readonly SelectionAsset[];
  attempts: readonly SelectionAttempt[];
  transcribedPairIds: ReadonlySet<string>;
}): PostcardPartition {
  const byId = new Map(input.assets.map((asset) => [asset.id, asset]));
  const byName = new Map(input.assets.map((asset) => [asset.originalFileName, asset]));
  const attemptsByPair = new Map<string, SelectionAttempt[]>();
  for (const attempt of input.attempts) {
    const list = attemptsByPair.get(attempt.pairId) ?? [];
    list.push(attempt);
    attemptsByPair.set(attempt.pairId, list);
  }
  for (const list of attemptsByPair.values()) {
    list.sort((a, b) => a.attempt - b.attempt);
  }

  const eligible: EligiblePostcard[] = [];
  const skippedTranscribed: string[] = [];
  const skippedSubmitted: string[] = [];
  let skippedNotPostcard = 0;
  let skippedUnresolved = 0;
  const seen = new Set<string>();

  for (const id of input.selectedIds) {
    const asset = byId.get(id);
    const parsed = asset ? parsePostcardFileName(asset.originalFileName) : null;
    if (!asset || !parsed) {
      skippedNotPostcard += 1;
      continue;
    }
    const writing =
      parsed.side === "r"
        ? asset
        : byName.get(postcardMateFileName(asset.originalFileName) ?? "");
    if (!writing) {
      skippedUnresolved += 1;
      continue;
    }
    if (seen.has(parsed.stamp)) continue;
    seen.add(parsed.stamp);
    if (input.transcribedPairIds.has(parsed.stamp)) {
      skippedTranscribed.push(parsed.stamp);
      continue;
    }
    const rows = attemptsByPair.get(parsed.stamp) ?? [];
    const latest = rows.at(-1) ?? null;
    if (latest?.status === "submitted") {
      skippedSubmitted.push(parsed.stamp);
      continue;
    }
    const attempt = nextAttempt(rows.map((row) => row.attempt));
    eligible.push({
      pairId: parsed.stamp,
      assetId: writing.id,
      attempt,
      requestId: requestId(parsed.stamp, attempt),
    });
  }

  return {
    eligible,
    skippedTranscribed,
    skippedSubmitted,
    skippedNotPostcard,
    skippedUnresolved,
  };
}
