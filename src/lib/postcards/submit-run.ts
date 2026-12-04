import { parsePostcardFileName, postcardMateFileName } from "@/lib/assets/postcard-pair";
import { storePostcardTranscript } from "@/lib/gramps/postcards";
import { getAsset } from "@/lib/immich/assets";
import { immichJsonTarget } from "@/lib/immich/client";
import { loadPostcardTranscripts } from "@/lib/gramps/postcard-transcripts";
import {
  nextAttempt,
  requestId,
  shouldSubmit,
  type AttemptSnapshot,
} from "@/lib/postcards/attempts";
import {
  collectTranscribedPairIds,
  partitionPostcardSelection,
  type EligiblePostcard,
  type PostcardPartition,
  type SelectionAsset,
} from "@/lib/postcards/eligibility";
import { assertJsonlSize, buildBatchLine, type BatchRequestLine } from "@/lib/postcards/jsonl";
import { createBatch, createResponse, uploadBatchFile } from "@/lib/postcards/openai";
import { previewDataUrl } from "@/lib/postcards/preview";
import { PROMPT_VERSION } from "@/lib/postcards/prompt";
import { parseBatchLine } from "@/lib/postcards/response";
import { countsAsTranscription, handwrittenDateLines } from "@/lib/postcards/sections";
import {
  insertFinishedAttempt,
  insertSubmittedAttempt,
  listAttemptsForPairs,
  markGrampsWritten,
} from "@/lib/postcards/store";

export const DEFAULT_MODEL = "gpt-6.1-terra";

export type ChosenCard = EligiblePostcard;

type NamedAttempt = AttemptSnapshot & { pairId: string };

/** CLI selection. An open batch is never resent. Completed rows need --force. */
export function chooseForCli(input: {
  assets: readonly SelectionAsset[];
  attempts: readonly NamedAttempt[];
  force: boolean;
  pair?: string;
  limit: number;
}): ChosenCard[] {
  const byPair = new Map<string, NamedAttempt[]>();
  for (const attempt of input.attempts) {
    const list = byPair.get(attempt.pairId) ?? [];
    list.push(attempt);
    byPair.set(attempt.pairId, list);
  }
  const chosen: ChosenCard[] = [];
  for (const asset of input.assets) {
    const parsed = parsePostcardFileName(asset.originalFileName);
    if (!parsed) continue;
    if (
      input.pair &&
      parsed.stamp !== input.pair &&
      asset.originalFileName !== input.pair &&
      `card_${parsed.stamp}_r` !== input.pair
    ) {
      continue;
    }
    const rows = byPair.get(parsed.stamp) ?? [];
    const latest = rows.at(-1) ?? null;
    if (!shouldSubmit(latest, input.force)) continue;
    const attempt = nextAttempt(rows.map((row) => row.attempt));
    chosen.push({
      pairId: parsed.stamp,
      assetId: asset.id,
      attempt,
      requestId: requestId(parsed.stamp, attempt),
    });
    if (chosen.length >= input.limit) break;
  }
  return chosen;
}

type SearchPage = {
  assets: { items: SelectionAsset[] };
};

async function findAssetByFileName(fileName: string): Promise<SelectionAsset | null> {
  const data = await immichJsonTarget<SearchPage>("/api/search/metadata", {
    method: "POST",
    body: JSON.stringify({
      size: 5,
      filter: {
        originalFileName: { startsWith: fileName, endsWith: fileName },
      },
    }),
  });
  return data.assets.items.find((item) => item.originalFileName === fileName) ?? null;
}

/** Selected tiles plus the writing side of any selected picture. */
export async function loadSelectionAssets(
  assetIds: readonly string[],
): Promise<SelectionAsset[]> {
  const selected: SelectionAsset[] = [];
  for (const id of assetIds) {
    const asset = await getAsset(id);
    selected.push({ id: asset.id, originalFileName: asset.originalFileName });
  }
  const byName = new Map(selected.map((asset) => [asset.originalFileName, asset]));
  const extras: SelectionAsset[] = [];
  for (const asset of selected) {
    const parsed = parsePostcardFileName(asset.originalFileName);
    if (!parsed || parsed.side !== "f") continue;
    const mateName = postcardMateFileName(asset.originalFileName);
    if (!mateName || byName.has(mateName)) continue;
    const mate = await findAssetByFileName(mateName);
    if (!mate) continue;
    byName.set(mate.originalFileName, mate);
    extras.push(mate);
  }
  return [...selected, ...extras];
}

function selectedPairIds(
  selectedIds: readonly string[],
  assets: readonly SelectionAsset[],
): string[] {
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const ids = new Set<string>();
  for (const id of selectedIds) {
    const asset = byId.get(id);
    const parsed = asset ? parsePostcardFileName(asset.originalFileName) : null;
    if (parsed) ids.add(parsed.stamp);
  }
  return [...ids];
}

/** Explore rule: skip a stored transcript and an in-flight submission. */
export async function previewPostcardSelection(
  assetIds: readonly string[],
): Promise<PostcardPartition> {
  const assets = await loadSelectionAssets(assetIds);
  const pairIds = selectedPairIds(assetIds, assets);
  const [attempts, transcripts] = await Promise.all([
    listAttemptsForPairs(pairIds),
    loadPostcardTranscripts(pairIds),
  ]);
  return partitionPostcardSelection({
    selectedIds: assetIds,
    assets,
    attempts,
    transcribedPairIds: collectTranscribedPairIds(transcripts, attempts),
  });
}

export async function requestLines(
  cards: readonly ChosenCard[],
  model: string,
): Promise<BatchRequestLine[]> {
  const lines: BatchRequestLine[] = [];
  for (const card of cards) {
    const image = await previewDataUrl(card.assetId);
    lines.push(buildBatchLine(card.requestId, model, image));
  }
  return lines;
}

export function jsonlFromLines(lines: readonly BatchRequestLine[]): string {
  const jsonl = lines.map((line) => JSON.stringify(line)).join("\n") + "\n";
  assertJsonlSize(jsonl);
  return jsonl;
}

export type SyncOutcome = {
  requestId: string;
  pairId: string;
  status: string;
  stored: boolean;
  action?: "created" | "updated";
  dateLines: string[];
};

/** One Responses API call. Records a failed attempt and rethrows when the call fails. */
export async function submitSyncLine(
  card: ChosenCard,
  line: BatchRequestLine,
  model: string,
  isoDate: string,
): Promise<SyncOutcome> {
  let parsed;
  try {
    const body = await createResponse(line.body);
    parsed = parseBatchLine({
      custom_id: line.custom_id,
      response: { status_code: 200, body },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await insertFinishedAttempt({
      pairId: card.pairId,
      assetId: card.assetId,
      attempt: card.attempt,
      requestId: card.requestId,
      model,
      promptVersion: PROMPT_VERSION,
      status: "failed",
      sections: null,
      raw: { message },
      usage: null,
    });
    throw error;
  }
  if (!parsed) throw new Error(`No result for ${card.requestId}`);
  await insertFinishedAttempt({
    pairId: card.pairId,
    assetId: card.assetId,
    attempt: card.attempt,
    requestId: card.requestId,
    model,
    promptVersion: PROMPT_VERSION,
    status: parsed.status,
    sections: parsed.sections,
    raw: parsed.raw,
    usage: parsed.usage,
  });
  if (
    parsed.status !== "completed" ||
    !parsed.sections ||
    !countsAsTranscription(parsed.sections)
  ) {
    return {
      requestId: card.requestId,
      pairId: card.pairId,
      status: parsed.status,
      stored: false,
      dateLines: [],
    };
  }
  const action = await storePostcardTranscript({
    pairId: card.pairId,
    assetId: card.assetId,
    sections: parsed.sections,
    isoDate,
  });
  await markGrampsWritten(card.requestId);
  return {
    requestId: card.requestId,
    pairId: card.pairId,
    status: parsed.status,
    stored: true,
    action,
    dateLines: handwrittenDateLines(parsed.sections),
  };
}

export async function submitSyncCard(
  card: ChosenCard,
  model: string,
  isoDate: string,
): Promise<SyncOutcome> {
  const [line] = await requestLines([card], model);
  if (!line) throw new Error(`No request line for ${card.requestId}`);
  return submitSyncLine(card, line, model, isoDate);
}

export async function submitBatch(
  cards: readonly ChosenCard[],
  jsonl: string,
  model: string,
): Promise<string> {
  const fileId = await uploadBatchFile(jsonl);
  const batchId = await createBatch(fileId);
  for (const card of cards) {
    await insertSubmittedAttempt({
      pairId: card.pairId,
      assetId: card.assetId,
      attempt: card.attempt,
      requestId: card.requestId,
      model,
      promptVersion: PROMPT_VERSION,
      batchId,
    });
  }
  return batchId;
}
