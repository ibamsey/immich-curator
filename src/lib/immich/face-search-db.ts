import "server-only";
import { Pool } from "pg";

let pool: Pool | undefined;

export function requireFaceSearchDatabaseUrl(): string {
  const url = process.env.IMMICH_FACE_SEARCH_DATABASE_URL?.trim();
  if (!url) {
    throw new Error("IMMICH_FACE_SEARCH_DATABASE_URL is required for face distances");
  }
  return url;
}

export function faceSearchPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: requireFaceSearchDatabaseUrl(),
      max: 2,
    });
  }
  return pool;
}

export function parsePgVector(value: unknown): number[] | null {
  if (Array.isArray(value)) {
    const nums = value.map(Number);
    return nums.every((n) => Number.isFinite(n)) ? nums : null;
  }
  if (typeof value !== "string") return null;
  const inner = value.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!inner) return null;
  const nums = inner.split(",").map((part) => Number(part.trim()));
  return nums.every((n) => Number.isFinite(n)) ? nums : null;
}

export function vectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

export type FaceNeighbor = { faceId: string; distance: number };
export type FaceEmbeddingRow = { faceId: string; embedding: number[] };

export type FaceSearchReader = {
  getEmbedding(faceId: string): Promise<number[] | null>;
  nearestNeighbors(
    embedding: number[],
    options: { excludeFaceId: string; maxDistance: number; limit: number },
  ): Promise<FaceNeighbor[]>;
  embeddingsFor(faceIds: string[]): Promise<FaceEmbeddingRow[]>;
};

export const postgresFaceSearchReader: FaceSearchReader = {
  async getEmbedding(faceId) {
    const res = await faceSearchPool().query<{ embedding: string }>(
      `SELECT embedding::text AS embedding FROM face_search WHERE "faceId" = $1::uuid`,
      [faceId],
    );
    return res.rows[0] ? parsePgVector(res.rows[0].embedding) : null;
  },

  async nearestNeighbors(embedding, options) {
    const res = await faceSearchPool().query<{ face_id: string; distance: number }>(
      `SELECT "faceId"::text AS face_id, (embedding <=> $1::vector)::float8 AS distance
       FROM face_search
       WHERE "faceId" <> $2::uuid
         AND embedding <=> $1::vector <= $3
       ORDER BY embedding <=> $1::vector
       LIMIT $4`,
      [vectorLiteral(embedding), options.excludeFaceId, options.maxDistance, options.limit],
    );
    return res.rows.map((row) => ({ faceId: row.face_id, distance: Number(row.distance) }));
  },

  async embeddingsFor(faceIds) {
    if (faceIds.length === 0) return [];
    const res = await faceSearchPool().query<{ face_id: string; embedding: string }>(
      `SELECT "faceId"::text AS face_id, embedding::text AS embedding
       FROM face_search
       WHERE "faceId" = ANY($1::uuid[])`,
      [faceIds],
    );
    const rows: FaceEmbeddingRow[] = [];
    for (const row of res.rows) {
      const embedding = parsePgVector(row.embedding);
      if (embedding) rows.push({ faceId: row.face_id, embedding });
    }
    return rows;
  },
};
