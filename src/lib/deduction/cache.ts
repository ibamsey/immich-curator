import { familyIntegrationPool } from "@/lib/gramps/db";
import { ImmichApiError, immichFetchTarget, immichJsonTarget } from "@/lib/immich/client";

export type AnalysisKind = "transcription" | "dating" | "scene" | "faces" | "physical";

export type StoredAnalysis = {
  kind: AnalysisKind;
  result: unknown;
  method: unknown;
  sources: unknown;
  status: string;
  pinned: boolean;
  analysedAt: string;
  store: "immich" | "postgres";
};

let metadataWritable: boolean | null = null;

export async function canWriteImmichMetadata(assetId?: string): Promise<boolean> {
  if (metadataWritable != null) return metadataWritable;
  if (!assetId) return false;
  return probeImmichMetadata(assetId);
}

export function setMetadataWritable(value: boolean): void {
  metadataWritable = value;
}

export async function saveAnalysis(input: {
  assetId: string;
  kind: AnalysisKind;
  result: unknown;
  method: unknown;
  sources?: unknown;
}): Promise<StoredAnalysis & { replaced?: string }> {
  const existing = await getAnalysis(input.assetId, input.kind);
  if (existing?.pinned) {
    throw new Error("Refusing to overwrite a pinned analysis");
  }
  if (metadataWritable == null) {
    await probeImmichMetadata(input.assetId);
  }
  const record: StoredAnalysis = {
    kind: input.kind,
    result: input.result,
    method: input.method,
    sources: input.sources ?? [],
    status: "proposed",
    pinned: false,
    analysedAt: new Date().toISOString(),
    store: "postgres",
  };
  if (metadataWritable) {
    try {
      record.store = "immich";
      await putImmichMetadata(input.assetId, `curator.${input.kind}`, record);
      return { ...record, replaced: existing?.analysedAt };
    } catch (error) {
      record.store = "postgres";
      if (!(error instanceof ImmichApiError)) throw error;
    }
  }
  await familyIntegrationPool().query(
    `INSERT INTO deduction_asset_analysis (asset_id, kind, result, method, sources, status, pinned, analysed_at)
     VALUES ($1,$2,$3,$4,$5,'proposed', false, now())
     ON CONFLICT (asset_id, kind) DO UPDATE SET
       result = $3, method = $4, sources = $5, status = 'proposed', analysed_at = now()`,
    [
      input.assetId,
      input.kind,
      JSON.stringify(input.result),
      JSON.stringify(input.method),
      JSON.stringify(input.sources ?? []),
    ],
  );
  return { ...record, replaced: existing?.analysedAt };
}

export async function getAnalysis(
  assetId: string,
  kind?: AnalysisKind,
): Promise<StoredAnalysis | null> {
  const all = await listAnalyses(assetId);
  if (kind) return all.find((item) => item.kind === kind) ?? null;
  return all[0] ?? null;
}

export async function listAnalyses(assetId: string): Promise<StoredAnalysis[]> {
  const fromDb = await familyIntegrationPool().query<StoredAnalysis>(
    `SELECT kind, result, method, sources, status, pinned, analysed_at AS "analysedAt"
     FROM deduction_asset_analysis WHERE asset_id = $1`,
    [assetId],
  );
  const rows: StoredAnalysis[] = fromDb.rows.map((row) => ({
    ...row,
    store: "postgres",
  }));
  if (!metadataWritable) return rows;
  try {
    const remote = await immichJsonTarget<Array<{ key?: string; value?: StoredAnalysis }>>(
      `/api/assets/${assetId}/metadata`,
    );
    if (Array.isArray(remote)) {
      for (const item of remote) {
        if (item.key?.startsWith("curator.") && item.value) {
          rows.push({ ...item.value, store: "immich" });
        }
      }
    }
  } catch {
    /* empty */
  }
  return rows;
}

async function putImmichMetadata(assetId: string, key: string, value: unknown): Promise<void> {
  const res = await immichFetchTarget(`/api/assets/${assetId}/metadata`, {
    method: "PUT",
    body: JSON.stringify({ items: [{ key, value }] }),
  });
  if (!res.ok) {
    throw new ImmichApiError(`Immich metadata write failed (${res.status})`, res.status);
  }
}

export async function deleteImmichMetadataKey(assetId: string, key: string): Promise<void> {
  const res = await immichFetchTarget(
    `/api/assets/${assetId}/metadata/${encodeURIComponent(key)}`,
    { method: "DELETE" },
  );
  if (!res.ok && res.status !== 404) {
    throw new ImmichApiError(`Immich metadata delete failed (${res.status})`, res.status);
  }
}

export async function listTranscriptions(): Promise<Array<{ assetId: string; text: string }>> {
  const res = await familyIntegrationPool().query<{ asset_id: string; result: unknown }>(
    `SELECT asset_id, result FROM deduction_asset_analysis WHERE kind = 'transcription'`,
  );
  return res.rows
    .map((row) => ({ assetId: row.asset_id, text: analysisText(row.result) }))
    .filter((row) => row.text);
}

function analysisText(result: unknown): string {
  if (typeof result === "string") return result;
  if (!result || typeof result !== "object") return "";
  const rec = result as { text?: unknown; transcript?: unknown };
  if (typeof rec.text === "string") return rec.text;
  if (typeof rec.transcript === "string") return rec.transcript;
  return "";
}

export async function probeImmichMetadata(assetId: string): Promise<boolean> {
  const key = "curator.probe";
  try {
    await putImmichMetadata(assetId, key, { ok: true, at: new Date().toISOString() });
    await deleteImmichMetadataKey(assetId, key);
    setMetadataWritable(true);
    return true;
  } catch {
    setMetadataWritable(false);
    return false;
  }
}
