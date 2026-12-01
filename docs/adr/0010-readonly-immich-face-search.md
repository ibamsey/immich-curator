# ADR 0010: Read-only Immich `face_search` for embedding distances

- **Status:** Accepted
- **Date:** 2026-11-21
- **Deciders:** Ian (operator)
- **Related:** [ADR-0001](./0001-server-side-immich-api.md), [ADR-0008](./0008-mcp-server.md), [ADR-0009](./0009-deduction-indexes-and-ledger.md), [D-US-003](../user-stories/deduction/US-003-compare-faces-by-distance.md)

## Context

The Immich HTTP API ranks people against a face (`GET /api/people?closestAssetId=`) but returns **order, not distance**, and only against each person’s one feature face. Isolated faces cannot be compared to each other through the API. Distances live in Postgres `face_search` (pgvector). Reading that table departs from [ADR-0001](./0001-server-side-immich-api.md), which keeps curator on the API.

[D-DES-001](../designs/deduction/DES-001-problem-and-approach.md) open question 1 asked whether to stay on ranks, lower Immich’s `minFaces`, or allow a read-only database role. Ranks are already shipped (`rank_people_for_face`). Clustering isolated faces needs true distances.

## Decision

1. Curator may open a **read-only** Postgres connection to Immich **solely** to read face embeddings.
2. Dedicated role `curator_face_search`: `SELECT` on `face_search`. Not the Immich application role. `asset_face` is not required: asset and person come from the in-memory snapshot ([ADR-0009](./0009-deduction-indexes-and-ledger.md)).
3. Connection string `IMMICH_FACE_SEARCH_DATABASE_URL` in `.env.local` only. Never git. Never `NEXT_PUBLIC_*`.
4. Distance is pgvector cosine `embedding <=> query` (Immich 3.3.5). Tools return that number; they do not invent a second scale.
5. All other Immich access stays on the HTTP API ([ADR-0001](./0001-server-side-immich-api.md)). Snapshots do not hold vectors.
6. Default `maxDistance` is **0.6** (pgvector cosine), from the probe below.

Immich Postgres is not published on the host. A loopback-only proxy (`127.0.0.1:5434` → compose service `database`) is used so the MCP process never talks to a LAN-exposed database port.

### Distance probe (2026-11-21, Immich 3.3.x, named ML faces only)

| Sample | n | min | p10 | p50 | p90 | max |
|--------|---|-----|-----|-----|-----|-----|
| Same named person (people with 2–40 ML faces) | 3968 pairs | 0.0039 | 0.3187 | 0.5302 | 0.7426 | 1.1058 |
| Different named people (random pairs) | 54420 pairs | 0.6118 | 0.8734 | 0.9721 | — | 1.2125 |

- `face_search` rows: 5454. ML faces: 5438. Isolated ML faces (`personGroupId` null): 2377. Named people: 128 (2294 ML faces).
- Same-person median (0.53) sits below different-person min (0.61). The same-person tail is long (p90 0.74): mixed clusters and look-alikes.
- Default **0.6** is just under different-person min, so typical same-person matches are kept and almost no different named people would pair. Relatives can still be closer than that; the number is not a probability.
- Operator: `curator_face_search`, `SELECT` on `face_search` only. `INSERT` is permission-denied. `asset_face` is not granted.

## Consequences

### Positive

- Isolated faces can be compared to each other.
- `find_similar_faces` and `cluster_unknown_faces` can run without changing Immich clustering.

### Negative / trade-offs

- A second database credential, with a tight grant.
- Schema of `face_search` is Immich’s; a server upgrade may break the query.
- Cosine distance is not a probability that two faces are the same person. Relatives resemble each other.

## References

- [D-UC-008](../use-cases/deduction/UC-008-find-similar-faces.md)
- [D-DES-001](../designs/deduction/DES-001-problem-and-approach.md) open question 1, [D-DES-006](../designs/deduction/DES-006-mcp-tool-specifications.md) §12
- [IP-2026-11-21-find-similar-faces](../implementation-plans/IP-2026-11-21-find-similar-faces.md)
