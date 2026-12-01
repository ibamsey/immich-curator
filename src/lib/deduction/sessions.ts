import { randomUUID } from "node:crypto";
import { familyIntegrationPool } from "@/lib/gramps/db";
import { isInvestigationRef, isScopeUuid } from "@/lib/deduction/investigation-ref";
import {
  activateInvestigation,
  getInvestigation,
  type StoredScope,
} from "@/lib/deduction/scope";
import type { InvestigationRecord, ScopeBrief } from "@/lib/deduction/types";

export const CLOSE_OPEN_SESSION_SQL = `UPDATE deduction_session
  SET ended_at = now(), summary = '(not closed)'
  WHERE scope_id = $1 AND ended_at IS NULL`;

type Queryable = {
  query: (text: string, values?: unknown[]) => Promise<{ rowCount?: number | null }>;
};

export async function closeOpenSessions(pool: Queryable, scopeId: string): Promise<void> {
  await pool.query(CLOSE_OPEN_SESSION_SQL, [scopeId]);
}

async function findByToken(token: string): Promise<InvestigationRecord | null> {
  if (isScopeUuid(token)) return getInvestigation(token);
  if (!isInvestigationRef(token)) return null;
  const res = await familyIntegrationPool().query<{ id: string }>(
    `SELECT id FROM deduction_scope WHERE ref = $1`,
    [token],
  );
  const id = res.rows[0]?.id;
  return id ? getInvestigation(id) : null;
}

export async function scopeLedgerCounts(scopeId: string): Promise<{
  evidence: number;
  hypotheses: Record<string, number>;
  openQuestions: number;
}> {
  const pool = familyIntegrationPool();
  const evidence = await pool.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM deduction_evidence WHERE scope_id = $1`,
    [scopeId],
  );
  const hypotheses = await pool.query<{ status: string; n: string }>(
    `SELECT status, count(*)::text AS n FROM deduction_hypothesis WHERE scope_id = $1 GROUP BY status`,
    [scopeId],
  );
  const questions = await pool.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM deduction_question WHERE scope_id = $1 AND status = 'open'`,
    [scopeId],
  );
  const byStatus: Record<string, number> = {};
  for (const row of hypotheses.rows) byStatus[row.status] = Number(row.n);
  return {
    evidence: Number(evidence.rows[0]?.n ?? 0),
    hypotheses: byStatus,
    openQuestions: Number(questions.rows[0]?.n ?? 0),
  };
}

export async function sessionCounts(sessionId: string): Promise<{
  evidence: number;
  hypotheses: number;
  questions: number;
}> {
  const pool = familyIntegrationPool();
  const evidence = await pool.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM deduction_evidence WHERE session_id = $1`,
    [sessionId],
  );
  const hypotheses = await pool.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM deduction_hypothesis WHERE session_id = $1`,
    [sessionId],
  );
  const questions = await pool.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM deduction_question WHERE session_id = $1`,
    [sessionId],
  );
  return {
    evidence: Number(evidence.rows[0]?.n ?? 0),
    hypotheses: Number(hypotheses.rows[0]?.n ?? 0),
    questions: Number(questions.rows[0]?.n ?? 0),
  };
}

export async function startSession(input: {
  scope?: string;
  agent: string;
  intent?: string;
  active?: StoredScope | null;
}): Promise<{
  sessionId: string;
  ref: string;
  scopeId: string;
  brief: ScopeBrief;
  evidence: number;
  hypotheses: Record<string, number>;
  openQuestions: number;
}> {
  let investigation: InvestigationRecord | null = null;
  const token = input.scope?.trim();
  if (token) {
    investigation = await findByToken(token);
    if (!investigation) throw new Error("Unknown investigation");
    if (isInvestigationRef(token) && !investigation.active) {
      investigation = await activateInvestigation(investigation.id);
    }
  } else if (input.active) {
    investigation = await getInvestigation(input.active.id);
  }
  if (!investigation) throw new Error("No active investigation");

  const pool = familyIntegrationPool();
  await closeOpenSessions(pool, investigation.id);
  const sessionId = randomUUID();
  await pool.query(
    `INSERT INTO deduction_session (id, scope_id, agent, intent)
     VALUES ($1, $2, $3, $4)`,
    [sessionId, investigation.id, input.agent, input.intent ?? null],
  );
  const counts = await scopeLedgerCounts(investigation.id);
  return {
    sessionId,
    ref: investigation.ref,
    scopeId: investigation.id,
    brief: investigation.brief,
    ...counts,
  };
}

export async function endSession(input: {
  sessionId: string;
  summary: string;
}): Promise<{
  sessionId: string;
  summary: string;
  evidence: number;
  hypotheses: number;
  questions: number;
}> {
  const pool = familyIntegrationPool();
  const res = await pool.query(
    `UPDATE deduction_session
     SET summary = $2, ended_at = COALESCE(ended_at, now())
     WHERE id = $1`,
    [input.sessionId, input.summary],
  );
  if (!res.rowCount) throw new Error("Unknown session");
  const counts = await sessionCounts(input.sessionId);
  return { sessionId: input.sessionId, summary: input.summary, ...counts };
}
