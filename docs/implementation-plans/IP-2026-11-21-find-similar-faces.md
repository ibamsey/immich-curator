# IP-2026-11-21: Find similar faces (read-only Immich `face_search`)

**Traces to:** [D-US-003](../user-stories/deduction/US-003-compare-faces-by-distance.md), [D-UC-008](../use-cases/deduction/UC-008-find-similar-faces.md), [D-DES-001](../designs/deduction/DES-001-problem-and-approach.md) Q1, [D-DES-006](../designs/deduction/DES-006-mcp-tool-specifications.md) §12, [ADR-0010](../adr/0010-readonly-immich-face-search.md)  
**Status:** Done

## Goal

Add `find_similar_faces` and `cluster_unknown_faces` to the LAN MCP server, using a read-only Immich Postgres role. Do not write Immich people, faces, or clusters.

## Prerequisites

- MCP unit `immich-curator-mcp` on port 3020
- `.env.local` with Immich API and `CURATOR_MCP_TOKEN`
- Immich Postgres reachable for a new `SELECT`-only role

## Tasks

1. Story, use case, ADR-0010, design and index updates, this plan.
2. Create `curator_face_search`; set `IMMICH_FACE_SEARCH_DATABASE_URL`; probe distances; record default `maxDistance` in ADR-0010.
3. `find_similar_faces` (k-NN + snapshot join; refuse manual faces).
4. `cluster_unknown_faces` (isolated embeddings, union-find; no Immich write).
5. Register tools, restart MCP, live checks.

## Verification

- [x] `npm test`; new files lint clean
- [x] Unauthenticated POST to `http://10.0.2.77:3020/mcp` is 401
- [x] `face_search` count is in the ballpark of ML faces (5454 embeddings, 5438 ML faces)
- [x] `find_similar_faces` on a named ML face returns other faces of that person near the top, with distances
- [x] A manual face is refused
- [x] `cluster_unknown_faces` returns groups; Immich people/faces unchanged
- [x] Curator `http://localhost:3000` still responds

## Out of scope

- Changing Immich `minFaces`
- Writing Immich clusters
- `apply_hypothesis`
- Loading embeddings for the whole library
