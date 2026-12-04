import { familyIntegrationPool } from "@/lib/gramps/db";
import type { AttemptStatus } from "@/lib/postcards/attempts";
import type { TranscriptSections } from "@/lib/postcards/sections";

export type AttemptRow = {
  pairId: string;
  assetId: string;
  attempt: number;
  requestId: string;
  status: AttemptStatus;
  batchId: string | null;
  grampsWrittenAt: Date | null;
};

type DbRow = {
  pair_id: string;
  asset_id: string;
  attempt: number;
  request_id: string;
  status: AttemptStatus;
  batch_id: string | null;
  gramps_written_at: Date | null;
};

function mapRow(row: DbRow): AttemptRow {
  return {
    pairId: row.pair_id,
    assetId: row.asset_id,
    attempt: row.attempt,
    requestId: row.request_id,
    status: row.status,
    batchId: row.batch_id,
    grampsWrittenAt: row.gramps_written_at,
  };
}

export async function listAttempts(): Promise<AttemptRow[]> {
  const res = await familyIntegrationPool().query<DbRow>(
    `SELECT pair_id, asset_id, attempt, request_id, status, batch_id, gramps_written_at
     FROM postcard_transcription_attempts
     ORDER BY pair_id, attempt`,
  );
  return res.rows.map(mapRow);
}

export type AttemptDetail = AttemptRow & {
  sections: TranscriptSections | null;
};

/** Attempt rows for the given pair ids, including stored sections. */
export async function listAttemptsForPairs(
  pairIds: readonly string[],
): Promise<AttemptDetail[]> {
  if (pairIds.length === 0) return [];
  const res = await familyIntegrationPool().query<
    DbRow & { sections: TranscriptSections | null }
  >(
    `SELECT pair_id, asset_id, attempt, request_id, status, batch_id,
            gramps_written_at, sections
     FROM postcard_transcription_attempts
     WHERE pair_id = ANY($1::text[])
     ORDER BY pair_id, attempt`,
    [pairIds],
  );
  return res.rows.map((row) => ({ ...mapRow(row), sections: row.sections }));
}

export async function insertSubmittedAttempt(input: {
  pairId: string;
  assetId: string;
  attempt: number;
  requestId: string;
  model: string;
  promptVersion: string;
  batchId: string;
}): Promise<void> {
  await familyIntegrationPool().query(
    `INSERT INTO postcard_transcription_attempts
       (pair_id, asset_id, side, attempt, request_id, model, prompt_version, batch_id, status)
     VALUES ($1, $2, 'r', $3, $4, $5, $6, $7, 'submitted')`,
    [
      input.pairId,
      input.assetId,
      input.attempt,
      input.requestId,
      input.model,
      input.promptVersion,
      input.batchId,
    ],
  );
}

export async function insertFinishedAttempt(input: {
  pairId: string;
  assetId: string;
  attempt: number;
  requestId: string;
  model: string;
  promptVersion: string;
  status: AttemptStatus;
  sections: TranscriptSections | null;
  raw: unknown;
  usage: unknown;
}): Promise<void> {
  await familyIntegrationPool().query(
    `INSERT INTO postcard_transcription_attempts
       (pair_id, asset_id, side, attempt, request_id, model, prompt_version,
        status, sections, raw_response, usage, imported_at)
     VALUES ($1, $2, 'r', $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, now())`,
    [
      input.pairId,
      input.assetId,
      input.attempt,
      input.requestId,
      input.model,
      input.promptVersion,
      input.status,
      input.sections ? JSON.stringify(input.sections) : null,
      JSON.stringify(input.raw ?? null),
      JSON.stringify(input.usage ?? null),
    ],
  );
}

export async function listPendingGrampsWrites(): Promise<
  Array<AttemptRow & { sections: TranscriptSections }>
> {
  const res = await familyIntegrationPool().query<
    DbRow & { sections: TranscriptSections }
  >(
    `SELECT pair_id, asset_id, attempt, request_id, status, batch_id, gramps_written_at, sections
     FROM postcard_transcription_attempts
     WHERE status = 'completed' AND gramps_written_at IS NULL AND sections IS NOT NULL`,
  );
  return res.rows.map((row) => ({ ...mapRow(row), sections: row.sections }));
}

export async function listOpenBatchIds(): Promise<string[]> {
  const res = await familyIntegrationPool().query<{ batch_id: string }>(
    `SELECT DISTINCT batch_id
     FROM postcard_transcription_attempts
     WHERE status = 'submitted' AND batch_id IS NOT NULL`,
  );
  return res.rows.map((row) => row.batch_id);
}

export async function recordImport(input: {
  requestId: string;
  status: AttemptStatus;
  sections: TranscriptSections | null;
  raw: unknown;
  usage: unknown;
}): Promise<AttemptRow | null> {
  const res = await familyIntegrationPool().query<DbRow>(
    `UPDATE postcard_transcription_attempts
     SET status = $2,
         sections = $3::jsonb,
         raw_response = $4::jsonb,
         usage = $5::jsonb,
         imported_at = now()
     WHERE request_id = $1
     RETURNING pair_id, asset_id, attempt, request_id, status, batch_id, gramps_written_at`,
    [
      input.requestId,
      input.status,
      input.sections ? JSON.stringify(input.sections) : null,
      JSON.stringify(input.raw ?? null),
      JSON.stringify(input.usage ?? null),
    ],
  );
  const row = res.rows[0];
  return row ? mapRow(row) : null;
}

export async function markBatchUnresolved(
  batchId: string,
  status: "failed" | "expired",
): Promise<number> {
  const res = await familyIntegrationPool().query(
    `UPDATE postcard_transcription_attempts
     SET status = $2, imported_at = now()
     WHERE batch_id = $1 AND status = 'submitted'`,
    [batchId, status],
  );
  return res.rowCount ?? 0;
}

export async function markGrampsWritten(requestId: string): Promise<void> {
  await familyIntegrationPool().query(
    `UPDATE postcard_transcription_attempts
     SET gramps_written_at = now()
     WHERE request_id = $1`,
    [requestId],
  );
}
