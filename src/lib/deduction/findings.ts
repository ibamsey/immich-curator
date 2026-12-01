import { getCuratorEnv } from "@/lib/config/curator-config.server";
import { faceBoxPixelsToPercent, type FaceBoxPercent } from "@/lib/people/face-box-layout";
import { insertEvidence } from "@/lib/deduction/ledger";
import { getInvestigation } from "@/lib/deduction/scope";
import { getSnapshot } from "@/lib/deduction/snapshot";
import { familyIntegrationPool } from "@/lib/gramps/db";
import type { IndexedFace } from "@/lib/deduction/types";

export type FindingSubject = {
  type: string;
  id: string;
  assetId: string | null;
  missing: boolean;
  box: FaceBoxPercent | null;
};

export type FindingEvidence = {
  id: string;
  kind: string;
  statement: string;
  strength: string;
  recordedBy: string;
  recordedAt: string;
  sessionId: string | null;
  subjects: FindingSubject[];
};

export type InvestigationFindings = {
  ref: string;
  operator: string;
  sessions: Array<{
    id: string;
    agent: string;
    intent: string | null;
    summary: string | null;
    startedAt: string;
    endedAt: string | null;
    evidenceCount: number;
    hypothesisCount: number;
    questionCount: number;
  }>;
  hypotheses: Array<{
    id: string;
    type: string;
    summary: string;
    confidence: string;
    status: string;
    proposedAt: string;
    alternatives: unknown;
    evidence: Array<{ evidenceId: string; bearing: string; statement: string | null }>;
  }>;
  evidence: FindingEvidence[];
  evidenceTotal: number;
  questions: Array<{
    id: string;
    question: string;
    forWhom: string | null;
    status: string;
    wouldSettle: unknown;
    subjects: FindingSubject[];
  }>;
};

function asIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function boxFor(face: IndexedFace | undefined): FaceBoxPercent | null {
  if (!face?.imageWidth || !face.imageHeight) return null;
  return faceBoxPixelsToPercent({
    imageWidth: face.imageWidth,
    imageHeight: face.imageHeight,
    x1: face.box.x1,
    y1: face.box.y1,
    x2: face.box.x2,
    y2: face.box.y2,
  });
}

export async function getInvestigationFindings(
  scopeId: string,
  options: { all?: boolean } = {},
): Promise<InvestigationFindings | null> {
  const investigation = await getInvestigation(scopeId);
  if (!investigation) return null;
  const pool = familyIntegrationPool();
  const limit = options.all ? 500 : 50;

  const sessions = await pool.query<{
    id: string;
    agent: string;
    intent: string | null;
    summary: string | null;
    started_at: Date | string;
    ended_at: Date | string | null;
    evidence_count: number;
    hypothesis_count: number;
    question_count: number;
  }>(
    `SELECT s.id, s.agent, s.intent, s.summary, s.started_at, s.ended_at,
            (SELECT count(*) FROM deduction_evidence e WHERE e.session_id = s.id)::int AS evidence_count,
            (SELECT count(*) FROM deduction_hypothesis h WHERE h.session_id = s.id)::int AS hypothesis_count,
            (SELECT count(*) FROM deduction_question q WHERE q.session_id = s.id)::int AS question_count
     FROM deduction_session s
     WHERE s.scope_id = $1
     ORDER BY s.started_at DESC`,
    [scopeId],
  );

  const evidenceTotal = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM deduction_evidence WHERE scope_id = $1`,
    [scopeId],
  );

  const evidenceRows = await pool.query<{
    id: string;
    kind: string;
    statement: string;
    strength: string;
    recorded_by: string;
    recorded_at: Date | string;
    session_id: string | null;
  }>(
    `SELECT id, kind, statement, strength, recorded_by, recorded_at, session_id
     FROM deduction_evidence
     WHERE scope_id = $1
     ORDER BY recorded_at DESC
     LIMIT $2`,
    [scopeId, limit],
  );

  const hypothesisRows = await pool.query<{
    id: string;
    type: string;
    summary: string;
    confidence: string;
    status: string;
    proposed_at: Date | string;
    alternatives: unknown;
    evidence_id: string | null;
    bearing: string | null;
    evidence_statement: string | null;
  }>(
    `SELECT h.id, h.type, h.summary, h.confidence, h.status, h.proposed_at, h.alternatives,
            he.evidence_id, he.bearing, ev.statement AS evidence_statement
     FROM deduction_hypothesis h
     LEFT JOIN deduction_hypothesis_evidence he ON he.hypothesis_id = h.id
     LEFT JOIN deduction_evidence ev ON ev.id = he.evidence_id
     WHERE h.scope_id = $1
     ORDER BY h.proposed_at DESC`,
    [scopeId],
  );

  const questionRows = await pool.query<{
    id: string;
    question: string;
    for_whom: string | null;
    status: string;
    would_settle: unknown;
  }>(
    `SELECT id, question, for_whom, status, would_settle
     FROM deduction_question
     WHERE scope_id = $1
     ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at ASC`,
    [scopeId],
  );

  const ownerIds = [
    ...evidenceRows.rows.map((row) => row.id),
    ...questionRows.rows.map((row) => row.id),
  ];
  const subjectRows = ownerIds.length
    ? await pool.query<{
        owner_kind: string;
        owner_id: string;
        subject_type: string;
        subject_id: string;
      }>(
        `SELECT owner_kind, owner_id, subject_type, subject_id
         FROM deduction_subject
         WHERE owner_id = ANY($1::uuid[])`,
        [ownerIds],
      )
    : { rows: [] };

  let faces = new Map<string, IndexedFace>();
  let assetIds = new Set<string>();
  try {
    const snapshot = await getSnapshot(false);
    faces = snapshot.faces;
    assetIds = new Set(snapshot.assets.keys());
  } catch {
    faces = new Map();
  }

  function subjectsFor(ownerKind: string, ownerId: string): FindingSubject[] {
    return subjectRows.rows
      .filter((row) => row.owner_kind === ownerKind && row.owner_id === ownerId)
      .map((row) => {
        if (row.subject_type === "face") {
          const face = faces.get(row.subject_id);
          return {
            type: row.subject_type,
            id: row.subject_id,
            assetId: face?.assetId ?? null,
            missing: !face,
            box: boxFor(face),
          };
        }
        if (row.subject_type === "asset") {
          return {
            type: row.subject_type,
            id: row.subject_id,
            assetId: row.subject_id,
            missing: assetIds.size > 0 && !assetIds.has(row.subject_id),
            box: null,
          };
        }
        return {
          type: row.subject_type,
          id: row.subject_id,
          assetId: null,
          missing: false,
          box: null,
        };
      });
  }

  const hypotheses = new Map<string, InvestigationFindings["hypotheses"][number]>();
  for (const row of hypothesisRows.rows) {
    let item = hypotheses.get(row.id);
    if (!item) {
      item = {
        id: row.id,
        type: row.type,
        summary: row.summary,
        confidence: row.confidence,
        status: row.status,
        proposedAt: asIso(row.proposed_at),
        alternatives: row.alternatives,
        evidence: [],
      };
      hypotheses.set(row.id, item);
    }
    if (row.evidence_id && row.bearing) {
      item.evidence.push({
        evidenceId: row.evidence_id,
        bearing: row.bearing,
        statement: row.evidence_statement,
      });
    }
  }

  return {
    ref: investigation.ref,
    operator: getCuratorEnv().operatorEmail ?? "operator",
    sessions: sessions.rows.map((row) => ({
      id: row.id,
      agent: row.agent,
      intent: row.intent,
      summary: row.summary,
      startedAt: asIso(row.started_at),
      endedAt: row.ended_at ? asIso(row.ended_at) : null,
      evidenceCount: Number(row.evidence_count),
      hypothesisCount: Number(row.hypothesis_count),
      questionCount: Number(row.question_count),
    })),
    hypotheses: [...hypotheses.values()],
    evidence: evidenceRows.rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      statement: row.statement,
      strength: row.strength,
      recordedBy: row.recorded_by,
      recordedAt: asIso(row.recorded_at),
      sessionId: row.session_id,
      subjects: subjectsFor("evidence", row.id),
    })),
    evidenceTotal: Number(evidenceTotal.rows[0]?.n ?? 0),
    questions: questionRows.rows.map((row) => ({
      id: row.id,
      question: row.question,
      forWhom: row.for_whom,
      status: row.status,
      wouldSettle: row.would_settle,
      subjects: subjectsFor("question", row.id),
    })),
  };
}

export async function addInvestigationNote(input: {
  scopeId: string;
  statement: string;
  kind: "annotation" | "testimony";
  subjects: Array<{ type: string; id: string }>;
}): Promise<{ id: string }> {
  const existing = await getInvestigation(input.scopeId);
  if (!existing) throw new Error("Unknown investigation");
  const row = await insertEvidence({
    scopeId: input.scopeId,
    kind: input.kind,
    statement: input.statement,
    data: {},
    source: { tool: "curator-note" },
    strength: "moderate",
    recordedBy: getCuratorEnv().operatorEmail ?? "operator",
    subjects: input.subjects,
    attachSession: false,
  });
  return { id: row.id };
}
