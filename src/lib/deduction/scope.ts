import { randomUUID } from "node:crypto";
import { familyIntegrationPool } from "@/lib/gramps/db";
import { randomInvestigationRef } from "@/lib/deduction/investigation-ref";
import { aliveInWindow } from "@/lib/deduction/tree-logic";
import type {
  DeductionSnapshot,
  InvestigationRecord,
  ScopeBrief,
  ScopeSelection,
} from "@/lib/deduction/types";

export type StoredScope = {
  id: string;
  ref: string;
  brief: ScopeBrief;
};

type ScopeRow = {
  id: string;
  ref: string;
  title: string;
  brief: ScopeBrief;
  active: boolean;
  created_at: Date | string;
  updated_at: Date | string;
  evidence_count: string | number;
  hypothesis_count: string | number;
  question_count: string | number;
};

const SCOPE_SELECT = `
  SELECT
    s.id,
    s.ref,
    s.title,
    s.brief,
    s.active,
    s.created_at,
    s.updated_at,
    (SELECT count(*) FROM deduction_evidence e WHERE e.scope_id = s.id)::int AS evidence_count,
    (SELECT count(*) FROM deduction_hypothesis h WHERE h.scope_id = s.id)::int AS hypothesis_count,
    (SELECT count(*) FROM deduction_question q WHERE q.scope_id = s.id)::int AS question_count
  FROM deduction_scope s
`;

function asIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function mapScopeRow(row: ScopeRow): InvestigationRecord {
  return {
    id: row.id,
    ref: row.ref,
    title: row.title,
    brief: row.brief,
    active: row.active,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    evidenceCount: Number(row.evidence_count),
    hypothesisCount: Number(row.hypothesis_count),
    questionCount: Number(row.question_count),
  };
}

export async function loadActiveScope(): Promise<StoredScope | null> {
  const res = await familyIntegrationPool().query<{ id: string; ref: string; brief: ScopeBrief }>(
    `SELECT id, ref, brief FROM deduction_scope WHERE active = true ORDER BY updated_at DESC LIMIT 1`,
  );
  const row = res.rows[0];
  return row ? { id: row.id, ref: row.ref, brief: row.brief } : null;
}

export async function listInvestigations(): Promise<InvestigationRecord[]> {
  const res = await familyIntegrationPool().query<ScopeRow>(
    `${SCOPE_SELECT} ORDER BY s.active DESC, s.updated_at DESC`,
  );
  return res.rows.map(mapScopeRow);
}

export async function getInvestigation(id: string): Promise<InvestigationRecord | null> {
  const res = await familyIntegrationPool().query<ScopeRow>(
    `${SCOPE_SELECT} WHERE s.id = $1`,
    [id],
  );
  const row = res.rows[0];
  return row ? mapScopeRow(row) : null;
}

export async function createInvestigation(
  brief: ScopeBrief,
  activate = false,
): Promise<InvestigationRecord> {
  const id = randomUUID();
  const pool = familyIntegrationPool();
  if (activate) {
    await pool.query(`UPDATE deduction_scope SET active = false WHERE active = true`);
  }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      await pool.query(
        `INSERT INTO deduction_scope (id, ref, title, brief, active)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, randomInvestigationRef(), brief.title, brief, activate],
      );
      break;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "23505" && attempt < 7) continue;
      throw error;
    }
  }
  const created = await getInvestigation(id);
  if (!created) throw new Error("Failed to load created investigation");
  return created;
}

export async function updateInvestigation(
  id: string,
  brief: ScopeBrief,
): Promise<InvestigationRecord | null> {
  const res = await familyIntegrationPool().query(
    `UPDATE deduction_scope
     SET title = $2, brief = $3, updated_at = now()
     WHERE id = $1`,
    [id, brief.title, brief],
  );
  if (res.rowCount === 0) return null;
  return getInvestigation(id);
}

export async function activateInvestigation(
  id: string,
): Promise<InvestigationRecord | null> {
  const pool = familyIntegrationPool();
  const existing = await pool.query(`SELECT id FROM deduction_scope WHERE id = $1`, [id]);
  if (!existing.rows[0]) return null;
  await pool.query(`UPDATE deduction_scope SET active = false WHERE active = true`);
  await pool.query(
    `UPDATE deduction_scope SET active = true, updated_at = now() WHERE id = $1`,
    [id],
  );
  return getInvestigation(id);
}

export async function deleteInvestigation(id: string): Promise<boolean> {
  const pool = familyIntegrationPool();
  const existing = await pool.query(`SELECT id FROM deduction_scope WHERE id = $1`, [id]);
  if (!existing.rows[0]) return false;
  await pool.query(`UPDATE deduction_evidence SET scope_id = NULL WHERE scope_id = $1`, [id]);
  await pool.query(`UPDATE deduction_hypothesis SET scope_id = NULL WHERE scope_id = $1`, [id]);
  await pool.query(`UPDATE deduction_question SET scope_id = NULL WHERE scope_id = $1`, [id]);
  await pool.query(`DELETE FROM deduction_session WHERE scope_id = $1`, [id]);
  await pool.query(`DELETE FROM deduction_scope WHERE id = $1`, [id]);
  return true;
}

export async function saveScope(brief: ScopeBrief): Promise<StoredScope> {
  const created = await createInvestigation(brief, true);
  return { id: created.id, ref: created.ref, brief: created.brief };
}

export function applyScope(snapshot: DeductionSnapshot, brief: ScopeBrief | null): ScopeSelection {
  const excludeAssets = new Set(brief?.exclude?.assetIds ?? []);
  const excludePeople = new Set(brief?.exclude?.personIds ?? []);
  const maxFaces = brief?.exclude?.maxFacesPerAsset;
  const collectionAlbums = brief?.collections?.albumIds ?? [];
  const collectionTags = brief?.collections?.tagValues ?? [];
  const collectionAssets = brief?.collections?.assetIds ?? [];
  const hasCollection =
    collectionAlbums.length > 0 || collectionTags.length > 0 || collectionAssets.length > 0;

  const assetIds = new Set<string>();
  for (const asset of snapshot.assets.values()) {
    if (excludeAssets.has(asset.assetId)) continue;
    if (maxFaces != null && asset.faceIds.length > maxFaces) continue;
    if (hasCollection) {
      const inAlbums = collectionAlbums.some((id) => asset.albumIds.includes(id));
      const inTags = collectionTags.some((tag) => asset.tags.includes(tag));
      const inIds = collectionAssets.includes(asset.assetId);
      if (!inAlbums && !inTags && !inIds) continue;
    }
    assetIds.add(asset.assetId);
  }

  const faceIds = new Set<string>();
  const immichPersonIds = new Set<string>();
  for (const assetId of assetIds) {
    const asset = snapshot.assets.get(assetId);
    if (!asset) continue;
    for (const faceId of asset.faceIds) {
      const face = snapshot.faces.get(faceId);
      if (!face) continue;
      faceIds.add(faceId);
      if (face.personId && !excludePeople.has(face.personId)) {
        immichPersonIds.add(face.personId);
      }
    }
  }
  for (const person of snapshot.immichPeople.values()) {
    if (person.named && !excludePeople.has(person.id)) {
      if (!hasCollection) immichPersonIds.add(person.id);
    }
  }

  const surnames = (brief?.families ?? []).map((family) => family.surname.toLowerCase());
  const anchors = (brief?.families ?? []).flatMap((family) => family.anchors ?? []);
  const placeNeedles = (brief?.places ?? []).flatMap((place) =>
    [place.name, ...(place.includes ?? [])].map((text) => text.toLowerCase()),
  );
  const from = brief?.dates?.from;
  const to = brief?.dates?.to;

  const seedHandles = new Set<string>();
  for (const id of anchors) {
    const handle = snapshot.treeByGrampsId.get(id) ?? (snapshot.treePeople.has(id) ? id : null);
    if (handle) seedHandles.add(handle);
  }
  const related = expandRelated(snapshot, seedHandles, 3);

  const treeHandles = new Set<string>();
  const familyHandles = new Set<string>();
  for (const person of snapshot.treePeople.values()) {
    if (from != null && to != null) {
      const life = aliveInWindow(person.birthYear, person.deathYear, from, to);
      if (!life.pass) continue;
    } else if (from != null && person.deathYear != null && person.deathYear < from) {
      continue;
    } else if (to != null && person.birthYear != null && person.birthYear > to) {
      continue;
    }
    if (surnames.length > 0 || anchors.length > 0) {
      const surnameOk =
        person.surname != null && surnames.includes(person.surname.toLowerCase());
      const relatedOk = related.has(person.handle);
      if (!surnameOk && !relatedOk) continue;
    }
    if (placeNeedles.length > 0 && person.placeNames.length > 0) {
      const placeOk = person.placeNames.some((place) =>
        placeNeedles.some((needle) => place.toLowerCase().includes(needle)),
      );
      if (!placeOk) continue;
    }
    treeHandles.add(person.handle);
    for (const family of [...person.familyHandles, ...person.parentFamilyHandles]) {
      familyHandles.add(family);
    }
  }

  return { assetIds, faceIds, immichPersonIds, treeHandles, familyHandles };
}

function expandRelated(
  snapshot: DeductionSnapshot,
  seeds: Set<string>,
  maxDegrees: number,
): Set<string> {
  const seen = new Set(seeds);
  let frontier = [...seeds];
  for (let degree = 0; degree < maxDegrees; degree += 1) {
    const next: string[] = [];
    for (const handle of frontier) {
      const person = snapshot.treePeople.get(handle);
      if (!person) continue;
      for (const familyHandle of [...person.familyHandles, ...person.parentFamilyHandles]) {
        const family = snapshot.families.get(familyHandle);
        if (!family) continue;
        const members = [
          family.fatherHandle,
          family.motherHandle,
          ...family.childHandles,
        ].filter((id): id is string => Boolean(id));
        for (const member of members) {
          if (!seen.has(member)) {
            seen.add(member);
            next.push(member);
          }
        }
      }
    }
    frontier = next;
  }
  return seen;
}

export function countsFromSelection(
  snapshot: DeductionSnapshot,
  selection: ScopeSelection,
): {
  assets: number;
  faces: number;
  immichPeople: number;
  treePeople: number;
  treeFamilies: number;
  documents: number;
} {
  return {
    assets: selection.assetIds.size,
    faces: selection.faceIds.size,
    immichPeople: selection.immichPersonIds.size,
    treePeople: selection.treeHandles.size,
    treeFamilies: selection.familyHandles.size,
    documents: 0,
  };
}
