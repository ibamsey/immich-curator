# IP-2026-11-21: MCP deduction tools (tiers 1 and 2)

**Traces to:** [D-US-001](../user-stories/deduction/US-001-identify-people-from-cursor.md), [D-UC-001](../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-006](../use-cases/deduction/UC-006-record-question-and-testimony.md), [D-DES-001](../designs/deduction/DES-001-problem-and-approach.md)–[D-DES-009](../designs/deduction/DES-009-names-and-transcription-conventions.md), [ADR-0008](../adr/0008-mcp-server.md), [ADR-0009](../adr/0009-deduction-indexes-and-ledger.md)  
**Status:** Done

## Goal

Add tier 1 and 2 identification tools to the LAN MCP server so an agent can scope an investigation, inspect photographs, rank faces, search the tree, parse names, cache analyses, and keep an evidence ledger — without writing people, faces, or tree records.

## Prerequisites

- `.env.local` with Immich, Gramps, `FAMILY_INTEGRATION_DATABASE_URL`, and `CURATOR_MCP_TOKEN`
- MCP unit `immich-curator-mcp` on port 3020
- Deduction designs D-DES-001–009

## Tasks

1. Story, use cases, ADR-0009, and this plan (this folder).
2. Name parser and matcher with Vitest; replace `splitName` in Gramps `personBody`. Do not rewrite I0504.
3. `deduction_*` tables in `family_integration`; in-memory Immich and Gramps snapshots.
4. Probe Immich asset metadata PUT; store analyses on the asset or in `deduction_asset_analysis`.
5. Twelve tier 1 tools plus `find_people` name matching; `get_asset_image` via sharp.
6. Fifteen tier 2 tools: related assets, co-occurrence, tree extras, cache, ledger, `find_mentions`.
7. Register tools, restart the MCP unit, run unit tests and live checks.

## Verification

- [x] `npm test` (123 tests). New deduction/MCP files lint clean. Repo-wide `npm run lint` still reports existing UI hook/ref errors unrelated to this work.
- [x] Unauthenticated POST to `http://10.0.2.77:3020/mcp` is 401
- [x] `get_collection_overview` counts are in the same ballpark as D-DES-002 (358 assets, 1260 faces, 101 named people, 2008 tree people)
- [x] `set_scope` with South Devon 1900–1950 reduces tree people to 439
- [x] `find_people` name `Ned` returns Ned/Edward, not `(nee …)` names
- [x] `resolve_name` `Matilda Brain` grades Caroline Matilda Halliday (I0041) as `form`
- [x] `resolve_name` `?oralie ???` returns Immich `[?]oralie ???` with grade `pattern`
- [x] `rank_people_for_face` on Ned Bamsey's ML face ranks that person first
- [x] `get_asset_image` `annotated` returns a JPEG
- [x] `save_asset_analysis` round-trip works (Immich `curator.dating`, status `proposed`)
- [x] `propose_hypothesis` / `check_hypothesis` / `list_hypotheses` store a draft without touching Immich people or Gramps
- [x] Curator `http://localhost:3000` still responds (307)

28 tools registered. Analyses use Immich asset metadata (`PUT` body `{ items: [{ key, value }] }`, [ADR-0009](../adr/0009-deduction-indexes-and-ledger.md)). Cursor must reconnect to the MCP server to see the new tools.

## Out of scope

- `decide_hypothesis`, `apply_hypothesis`, `undo_application`
- `find_similar_faces`
- Letter tools
- MCP prompt registration
- Correcting Gramps I0504
- A curator review UI for hypotheses
