# D-UC-008: Find similar faces and suggested unknown groups

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich Postgres (`face_search`, read-only), Immich HTTP API (snapshot), ledger  
**Channel:** immich-curator MCP server  
**Preconditions:**

- [D-UC-001](./UC-001-set-investigation-scope.md) may have limited photographs.
- [ADR-0010](../../adr/0010-readonly-immich-face-search.md) is in force: a read-only role can `SELECT` from `face_search`.
- The query face is a machine-detected face with an embedding (not a manual face).

## Main flow

1. Ian asks which faces look like an unnamed face, often after [D-UC-004](./UC-004-propose-identity.md) step 2 (`list_unknown_faces`, `rank_people_for_face`).
2. Cursor calls `find_similar_faces` with that `faceId`. The server refuses a manual face. Distances are pgvector cosine. Faces on the same photograph are omitted by default.
3. Optionally Cursor calls `cluster_unknown_faces` to see groups of isolated faces closer than `maxDistance`.
4. Cursor may record a close match as evidence (`kind: "face-cluster"` or `"visual"`) and propose a `name-cluster` or `face-is-person` hypothesis. No tool in this use case writes Immich people, faces, or clusters.

## Alternate flows

- `onlyIsolated: true` on `find_similar_faces` when looking for other unnamed faces of the same unknown person.
- A face with no `face_search` row is refused, the same as a manual face.
- Scope applies unless `ignoreScope: true`.

## Postconditions

- Distances and suggested groups are returned in the tool answer. They are not stored in Immich.
- Immich people, faces, and clusters are unchanged.

**Traces to:** [D-US-003](../../user-stories/deduction/US-003-compare-faces-by-distance.md)  
**Informs:** [D-DES-006](../../designs/deduction/DES-006-mcp-tool-specifications.md), [ADR-0010](../../adr/0010-readonly-immich-face-search.md)
