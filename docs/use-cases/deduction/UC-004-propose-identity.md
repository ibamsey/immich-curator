# D-UC-004: Propose an identity for a face or cluster

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich API, Gramps API, ledger  
**Channel:** immich-curator MCP server  
**Preconditions:**

- [D-UC-001](./UC-001-set-investigation-scope.md) may have limited candidates.
- The face or cluster is in scope.

## Main flow

1. Ian asks who an unnamed face or cluster might be, often after [D-UC-003](./UC-003-date-and-place-photograph.md).
2. Cursor calls `get_asset_dossier` and `list_unknown_faces` as needed, then `rank_people_for_face` (order only; Immich exposes no distance). Manual faces are refused.
3. Cursor calls `search_tree_candidates` with the date window, apparent age, sex, places, and any name. People who fail lifespan or age are eliminated; people with unknown dates are kept. The answer always includes that the person may not be in the tree.
4. Cursor may call `get_family`, `get_relationship`, `match_family_composition`, `get_cooccurrence`, `find_related_assets`, `find_similar_faces`, or `cluster_unknown_faces` to gather further observations ([D-UC-008](./UC-008-find-similar-faces.md)).
5. Cursor records observations with `record_evidence` and a claim with `propose_hypothesis`. `check_hypothesis` runs automatically. A claim with violations stays `draft`. A passing claim may be `proposed`.
6. `list_hypotheses` shows the queue. No tool in this use case accepts the claim or writes a name, face assignment, or link.

## Alternate flows

- Ranking among a short candidate list: `rank_people_for_face` with `among`.
- The same open claim is proposed again: the existing hypothesis identifier is returned.
- Related photographs (`find_related_assets`) may move the date or companions before the identity is proposed.

## Postconditions

- Evidence and at most one open hypothesis of that claim exist in `family_integration`.
- Immich people, faces, and Gramps records are unchanged.

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md)  
**Informs:** [D-DES-003](../../designs/deduction/DES-003-deduction-logic.md), [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md), [D-DES-006](../../designs/deduction/DES-006-mcp-tool-specifications.md)
