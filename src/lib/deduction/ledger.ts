import { randomUUID } from "node:crypto";
import { familyIntegrationPool } from "@/lib/gramps/db";
import type { HypothesisStatus, Strength } from "@/lib/deduction/types";

export type EvidenceRow = {
  id: string;
  scopeId: string | null;
  kind: string;
  statement: string;
  data: unknown;
  source: unknown;
  strength: Strength;
  independenceKey: string | null;
  recordedBy: string;
  recordedAt: string;
};

export type HypothesisRow = {
  id: string;
  scopeId: string | null;
  type: string;
  claim: unknown;
  summary: string;
  alternatives: unknown;
  confidence: string;
  checks: unknown;
  status: HypothesisStatus;
  proposedBy: string;
  proposedAt: string;
};

export async function insertEvidence(input: {
  scopeId: string | null;
  kind: string;
  statement: string;
  data: unknown;
  source: unknown;
  strength: Strength;
  independenceKey?: string | null;
  recordedBy: string;
  subjects: Array<{ type: string; id: string }>;
  assumes?: string[];
  /** Operator notes stay off the agent's open visit. */
  attachSession?: boolean;
}): Promise<EvidenceRow> {
  const pool = familyIntegrationPool();
  const sessionId =
    input.attachSession === false ? null : await openSessionId(input.scopeId);
  if (input.independenceKey) {
    const existing = await pool.query<{ id: string }>(
      `SELECT id FROM deduction_evidence
       WHERE kind = $1 AND independence_key = $2
       LIMIT 5`,
      [input.kind, input.independenceKey],
    );
    if (existing.rows[0]) {
      const row = await getEvidence(existing.rows[0].id);
      if (row) return row;
    }
  }
  const id = randomUUID();
  const res = await pool.query<EvidenceRow>(
    `INSERT INTO deduction_evidence
      (id, scope_id, session_id, kind, statement, data, source, strength, independence_key, recorded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING id, scope_id AS "scopeId", kind, statement, data, source, strength,
               independence_key AS "independenceKey", recorded_by AS "recordedBy",
               recorded_at AS "recordedAt"`,
    [
      id,
      input.scopeId,
      sessionId,
      input.kind,
      input.statement,
      JSON.stringify(input.data ?? {}),
      JSON.stringify(input.source ?? {}),
      input.strength,
      input.independenceKey ?? null,
      input.recordedBy,
    ],
  );
  await insertSubjects("evidence", id, input.subjects);
  for (const hypothesisId of input.assumes ?? []) {
    await pool.query(
      `INSERT INTO deduction_dependency (owner_kind, owner_id, depends_on)
       VALUES ('evidence', $1, $2) ON CONFLICT DO NOTHING`,
      [id, hypothesisId],
    );
  }
  return res.rows[0]!;
}

export async function getEvidence(id: string): Promise<EvidenceRow | null> {
  const res = await familyIntegrationPool().query<EvidenceRow>(
    `SELECT id, scope_id AS "scopeId", kind, statement, data, source, strength,
            independence_key AS "independenceKey", recorded_by AS "recordedBy",
            recorded_at AS "recordedAt"
     FROM deduction_evidence WHERE id = $1`,
    [id],
  );
  return res.rows[0] ?? null;
}

export async function insertHypothesis(input: {
  scopeId: string | null;
  type: string;
  claim: unknown;
  summary: string;
  alternatives: unknown;
  confidence: string;
  checks: unknown;
  status: HypothesisStatus;
  proposedBy: string;
  subjects: Array<{ type: string; id: string }>;
  evidence: Array<{ evidenceId: string; bearing: string; note?: string }>;
  dependsOn?: string[];
}): Promise<HypothesisRow> {
  const pool = familyIntegrationPool();
  const id = randomUUID();
  const sessionId = await openSessionId(input.scopeId);
  const res = await pool.query<HypothesisRow>(
    `INSERT INTO deduction_hypothesis
      (id, scope_id, session_id, type, claim, summary, alternatives, confidence, checks, status, proposed_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING id, scope_id AS "scopeId", type, claim, summary, alternatives, confidence,
               checks, status, proposed_by AS "proposedBy", proposed_at AS "proposedAt"`,
    [
      id,
      input.scopeId,
      sessionId,
      input.type,
      JSON.stringify(input.claim ?? {}),
      input.summary,
      JSON.stringify(input.alternatives ?? []),
      input.confidence,
      input.checks == null ? null : JSON.stringify(input.checks),
      input.status,
      input.proposedBy,
    ],
  );
  await insertSubjects("hypothesis", id, input.subjects);
  for (const item of input.evidence) {
    await pool.query(
      `INSERT INTO deduction_hypothesis_evidence (hypothesis_id, evidence_id, bearing, note)
       VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [id, item.evidenceId, item.bearing, item.note ?? null],
    );
  }
  for (const dep of input.dependsOn ?? []) {
    await pool.query(
      `INSERT INTO deduction_dependency (owner_kind, owner_id, depends_on)
       VALUES ('hypothesis', $1, $2) ON CONFLICT DO NOTHING`,
      [id, dep],
    );
  }
  return res.rows[0]!;
}

export async function findOpenHypothesis(type: string, summary: string): Promise<HypothesisRow | null> {
  const res = await familyIntegrationPool().query<HypothesisRow>(
    `SELECT id, scope_id AS "scopeId", type, claim, summary, alternatives, confidence,
            checks, status, proposed_by AS "proposedBy", proposed_at AS "proposedAt"
     FROM deduction_hypothesis
     WHERE type = $1 AND summary = $2 AND status IN ('draft','proposed','deferred')
     LIMIT 1`,
    [type, summary],
  );
  return res.rows[0] ?? null;
}

export async function getHypothesis(id: string): Promise<HypothesisRow | null> {
  const res = await familyIntegrationPool().query<HypothesisRow>(
    `SELECT id, scope_id AS "scopeId", type, claim, summary, alternatives, confidence,
            checks, status, proposed_by AS "proposedBy", proposed_at AS "proposedAt"
     FROM deduction_hypothesis WHERE id = $1`,
    [id],
  );
  return res.rows[0] ?? null;
}

export async function updateHypothesisChecks(
  id: string,
  checks: unknown,
  status?: HypothesisStatus,
): Promise<void> {
  await familyIntegrationPool().query(
    status
      ? `UPDATE deduction_hypothesis SET checks = $2, status = $3 WHERE id = $1`
      : `UPDATE deduction_hypothesis SET checks = $2 WHERE id = $1`,
    status ? [id, checks, status] : [id, checks],
  );
}

export async function listHypotheses(filters: {
  status?: string;
  type?: string;
  limit: number;
}): Promise<HypothesisRow[]> {
  const clauses: string[] = [];
  const values: unknown[] = [];
  if (filters.status) {
    values.push(filters.status);
    clauses.push(`status = $${values.length}`);
  }
  if (filters.type) {
    values.push(filters.type);
    clauses.push(`type = $${values.length}`);
  }
  values.push(filters.limit);
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const res = await familyIntegrationPool().query<HypothesisRow>(
    `SELECT id, scope_id AS "scopeId", type, claim, summary, alternatives, confidence,
            checks, status, proposed_by AS "proposedBy", proposed_at AS "proposedAt"
     FROM deduction_hypothesis ${where}
     ORDER BY proposed_at DESC
     LIMIT $${values.length}`,
    values,
  );
  return res.rows;
}

export async function insertQuestion(input: {
  scopeId: string | null;
  question: string;
  forWhom?: string;
  wouldSettle: string[];
}): Promise<{ id: string }> {
  const id = randomUUID();
  const sessionId = await openSessionId(input.scopeId);
  await familyIntegrationPool().query(
    `INSERT INTO deduction_question (id, scope_id, session_id, question, for_whom, would_settle)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, input.scopeId, sessionId, input.question, input.forWhom ?? null, input.wouldSettle],
  );
  return { id };
}

export async function listQuestions(status: "open" | "answered"): Promise<
  Array<{
    id: string;
    question: string;
    forWhom: string | null;
    wouldSettle: string[];
    status: string;
  }>
> {
  const res = await familyIntegrationPool().query<{
    id: string;
    question: string;
    forWhom: string | null;
    wouldSettle: string[];
    status: string;
  }>(
    `SELECT id, question, for_whom AS "forWhom", would_settle AS "wouldSettle", status
     FROM deduction_question WHERE status = $1
     ORDER BY jsonb_array_length(would_settle) DESC, created_at ASC`,
    [status],
  );
  return res.rows;
}

export async function closeQuestion(questionId: string, evidenceId: string): Promise<void> {
  await familyIntegrationPool().query(
    `UPDATE deduction_question SET status = 'answered', answer_evidence_id = $2 WHERE id = $1`,
    [questionId, evidenceId],
  );
}

export async function ledgerCounts(): Promise<{
  evidence: number;
  hypotheses: Record<string, number>;
  openQuestions: number;
}> {
  const pool = familyIntegrationPool();
  const evidence = await pool.query<{ n: string }>(`SELECT count(*)::text AS n FROM deduction_evidence`);
  const hypotheses = await pool.query<{ status: string; n: string }>(
    `SELECT status, count(*)::text AS n FROM deduction_hypothesis GROUP BY status`,
  );
  const questions = await pool.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM deduction_question WHERE status = 'open'`,
  );
  const byStatus: Record<string, number> = {};
  for (const row of hypotheses.rows) byStatus[row.status] = Number(row.n);
  return {
    evidence: Number(evidence.rows[0]?.n ?? 0),
    hypotheses: byStatus,
    openQuestions: Number(questions.rows[0]?.n ?? 0),
  };
}

export async function upsertReference(input: {
  kind: string;
  key: string;
  value: unknown;
  sources: unknown;
}): Promise<void> {
  await familyIntegrationPool().query(
    `INSERT INTO deduction_reference (kind, key, value, sources)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (kind, key) DO UPDATE SET value = $3, sources = $4, updated_at = now()`,
      [
        input.kind,
        input.key.toLowerCase(),
        JSON.stringify(input.value),
        JSON.stringify(input.sources ?? []),
      ],
  );
}

export async function listReferences(
  kind?: string,
  query?: string,
): Promise<Array<{ kind: string; key: string; value: unknown; sources: unknown; updatedAt: string }>> {
  const pool = familyIntegrationPool();
  if (kind && query) {
    const res = await pool.query(
      `SELECT kind, key, value, sources, updated_at AS "updatedAt"
       FROM deduction_reference WHERE kind = $1 AND (key ILIKE $2 OR value::text ILIKE $2)
       ORDER BY key`,
      [kind, `%${query}%`],
    );
    return res.rows;
  }
  if (kind) {
    const res = await pool.query(
      `SELECT kind, key, value, sources, updated_at AS "updatedAt"
       FROM deduction_reference WHERE kind = $1 ORDER BY key`,
      [kind],
    );
    return res.rows;
  }
  const res = await pool.query(
    `SELECT kind, key, value, sources, updated_at AS "updatedAt"
     FROM deduction_reference ORDER BY kind, key LIMIT 100`,
  );
  return res.rows;
}

export async function openSessionId(scopeId: string | null): Promise<string | null> {
  if (!scopeId) return null;
  const res = await familyIntegrationPool().query<{ id: string }>(
    `SELECT id FROM deduction_session
     WHERE scope_id = $1 AND ended_at IS NULL
     ORDER BY started_at DESC
     LIMIT 1`,
    [scopeId],
  );
  return res.rows[0]?.id ?? null;
}

async function insertSubjects(
  ownerKind: string,
  ownerId: string,
  subjects: Array<{ type: string; id: string }>,
): Promise<void> {
  const pool = familyIntegrationPool();
  for (const subject of subjects) {
    await pool.query(
      `INSERT INTO deduction_subject (owner_kind, owner_id, subject_type, subject_id)
       VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [ownerKind, ownerId, subject.type, subject.id],
    );
  }
}
