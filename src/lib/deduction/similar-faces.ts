import { deductionContext, withIndexedAt, type DeductionContext } from "@/lib/deduction/context";
import type { IndexedFace } from "@/lib/deduction/types";
import {
  postgresFaceSearchReader,
  type FaceSearchReader,
} from "@/lib/immich/face-search-db";

/** pgvector cosine; see ADR-0010 probe (same-person median 0.53, different-person min 0.61). */
export const DEFAULT_FACE_MAX_DISTANCE = 0.6;

const FACE_CAVEATS = [
  "Distance is pgvector cosine, not a probability.",
  "Relatives resemble each other.",
];

export type SimilarFacePerson = {
  id: string;
  name: string | null;
  unnamedCluster: boolean;
};

export type SimilarFaceHit = {
  faceId: string;
  assetId: string;
  distance: number;
  person: SimilarFacePerson | null;
};

export type FindSimilarFacesInput = {
  faceId: string;
  limit?: number;
  maxDistance?: number;
  onlyIsolated?: boolean;
  excludeSameAsset?: boolean;
  refresh?: boolean;
  ignoreScope?: boolean;
};

export type ClusterUnknownFacesInput = {
  maxDistance?: number;
  minFaces?: number;
  limit?: number;
  refresh?: boolean;
  ignoreScope?: boolean;
};

export type UnknownFaceCluster = {
  members: Array<{ faceId: string; assetId: string; person: SimilarFacePerson | null }>;
  count: number;
  diameter: number;
};

export function cosineDistance(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (denom === 0) return 1;
  return 1 - dot / denom;
}

export function personRef(face: IndexedFace): SimilarFacePerson | null {
  if (!face.personId) return null;
  return {
    id: face.personId,
    name: face.personName,
    unnamedCluster: face.unnamedCluster,
  };
}

function clampLimit(value: number | undefined, fallback: number): number {
  return Math.min(Math.max(value ?? fallback, 1), 100);
}

function isIsolatedUnknown(face: IndexedFace): boolean {
  return face.source !== "manual" && !face.personId;
}

export function findSimilarFacesFromSnapshot(
  ctx: DeductionContext,
  input: FindSimilarFacesInput,
  hits: Array<{ faceId: string; distance: number }>,
): { faces: SimilarFaceHit[]; of: number; caveats: string[] } {
  const query = ctx.snapshot.faces.get(input.faceId);
  if (!query) throw new Error("Unknown face");
  if (query.source === "manual") {
    throw new Error("Refusing to compare a manual face; it has no embedding");
  }
  const excludeSameAsset = input.excludeSameAsset ?? true;
  const onlyIsolated = Boolean(input.onlyIsolated);
  const limit = clampLimit(input.limit, 20);
  const faces: SimilarFaceHit[] = [];
  for (const hit of hits) {
    if (hit.faceId === input.faceId) continue;
    const face = ctx.snapshot.faces.get(hit.faceId);
    if (!face) continue;
    if (face.source === "manual") continue;
    if (!ctx.ignoreScope && !ctx.selection.faceIds.has(face.faceId)) continue;
    if (excludeSameAsset && face.assetId === query.assetId) continue;
    if (onlyIsolated && face.personName) continue;
    faces.push({
      faceId: face.faceId,
      assetId: face.assetId,
      distance: hit.distance,
      person: personRef(face),
    });
  }
  return {
    faces: faces.slice(0, limit),
    of: faces.length,
    caveats: FACE_CAVEATS,
  };
}

export function clusterUnknownFacesFromSnapshot(
  ctx: DeductionContext,
  input: ClusterUnknownFacesInput,
  embeddings: Array<{ faceId: string; embedding: number[] }>,
): {
  clusters: UnknownFaceCluster[];
  unclustered: number;
  maxDistanceUsed: number;
  caveats: string[];
} {
  const maxDistance = input.maxDistance ?? DEFAULT_FACE_MAX_DISTANCE;
  const minFaces = Math.max(input.minFaces ?? 2, 2);
  const limit = clampLimit(input.limit, 20);
  const byId = new Map(embeddings.map((row) => [row.faceId, row.embedding]));
  const isolated: IndexedFace[] = [];
  for (const faceId of ctx.selection.faceIds) {
    const face = ctx.snapshot.faces.get(faceId);
    if (!face || !isIsolatedUnknown(face)) continue;
    if (!byId.has(face.faceId)) continue;
    isolated.push(face);
  }
  const parent = isolated.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < isolated.length; i += 1) {
    const ei = byId.get(isolated[i].faceId);
    if (!ei) continue;
    for (let j = i + 1; j < isolated.length; j += 1) {
      const ej = byId.get(isolated[j].faceId);
      if (!ej) continue;
      if (cosineDistance(ei, ej) < maxDistance) {
        const ri = find(i);
        const rj = find(j);
        if (ri !== rj) parent[rj] = ri;
      }
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < isolated.length; i += 1) {
    const root = find(i);
    const list = groups.get(root) ?? [];
    list.push(i);
    groups.set(root, list);
  }
  const clusters: UnknownFaceCluster[] = [];
  let clusteredFaces = 0;
  for (const indexes of groups.values()) {
    if (indexes.length < minFaces) continue;
    let diameter = 0;
    for (let a = 0; a < indexes.length; a += 1) {
      const ea = byId.get(isolated[indexes[a]].faceId);
      if (!ea) continue;
      for (let b = a + 1; b < indexes.length; b += 1) {
        const eb = byId.get(isolated[indexes[b]].faceId);
        if (!eb) continue;
        const dist = cosineDistance(ea, eb);
        if (dist > diameter) diameter = dist;
      }
    }
    clusteredFaces += indexes.length;
    const members = indexes
      .map((idx) => isolated[idx])
      .sort((a, b) => a.faceId.localeCompare(b.faceId))
      .map((face) => ({
        faceId: face.faceId,
        assetId: face.assetId,
        person: personRef(face),
      }));
    clusters.push({ members, count: members.length, diameter });
  }
  clusters.sort((a, b) => b.count - a.count || a.diameter - b.diameter);
  return {
    clusters: clusters.slice(0, limit),
    unclustered: isolated.length - clusteredFaces,
    maxDistanceUsed: maxDistance,
    caveats: [
      ...FACE_CAVEATS,
      "Suggested groups only; Immich people and clusters are not written.",
    ],
  };
}

export async function findSimilarFaces(
  input: FindSimilarFacesInput,
  reader: FaceSearchReader = postgresFaceSearchReader,
) {
  const ctx = await deductionContext({
    refresh: input.refresh,
    ignoreScope: input.ignoreScope,
  });
  const face = ctx.snapshot.faces.get(input.faceId);
  if (!face) throw new Error("Unknown face");
  if (face.source === "manual") {
    throw new Error("Refusing to compare a manual face; it has no embedding");
  }
  const embedding = await reader.getEmbedding(input.faceId);
  if (!embedding) {
    throw new Error("Refusing to compare a face with no embedding");
  }
  const maxDistance = input.maxDistance ?? DEFAULT_FACE_MAX_DISTANCE;
  const limit = clampLimit(input.limit, 20);
  const fetchLimit = Math.min(500, Math.max(limit * 8, 80));
  const hits = await reader.nearestNeighbors(embedding, {
    excludeFaceId: input.faceId,
    maxDistance,
    limit: fetchLimit,
  });
  return withIndexedAt(ctx, findSimilarFacesFromSnapshot(ctx, input, hits));
}

export async function clusterUnknownFaces(
  input: ClusterUnknownFacesInput = {},
  reader: FaceSearchReader = postgresFaceSearchReader,
) {
  const ctx = await deductionContext({
    refresh: input.refresh,
    ignoreScope: input.ignoreScope,
  });
  const isolatedIds: string[] = [];
  for (const faceId of ctx.selection.faceIds) {
    const face = ctx.snapshot.faces.get(faceId);
    if (face && isIsolatedUnknown(face)) isolatedIds.push(faceId);
  }
  const embeddings = await reader.embeddingsFor(isolatedIds);
  return withIndexedAt(ctx, clusterUnknownFacesFromSnapshot(ctx, input, embeddings));
}
