# ADR 0009: Deduction indexes and ledger storage

- **Status:** Accepted
- **Date:** 2026-11-21
- **Deciders:** Ian (operator)
- **Related:** [ADR-0001](./0001-server-side-immich-api.md), [ADR-0007](./0007-gramps-immich-integration.md), [ADR-0008](./0008-mcp-server.md), [ADR-0010](./0010-readonly-immich-face-search.md), [D-US-001](../user-stories/deduction/US-001-identify-people-from-cursor.md)

## Context

Identification tools need to filter hundreds of photographs and thousands of tree people on every call (lifespan, age, place, co-occurrence, name rules). Hitting Immich and Gramps for each filter is too slow: Gramps rule queries take 0.6–10 seconds each. The agent also needs a durable record of evidence and hypotheses that survives an MCP process restart, without writing names into Immich or Gramps until a later story.

Per-photograph analyses (transcription, dating) should travel with the media if Immich will store them. That write (`PUT /api/assets/{id}/metadata`) had not been tested with the curator target key.

## Decision

1. The MCP process holds **in-memory snapshots** of Immich assets, faces and people, and of Gramps people, families, events and places. They are built on the first tool call and when a tool is passed `refresh: true`. Answers include `indexedAt`.
2. **Scope, evidence, hypotheses, questions and shared references** live in `family_integration`, beside `person_links` and `asset_media_links`. Curator is the only writer. Tables are named `deduction_*`.
3. **Per-photograph analyses** are stored on the Immich asset (`PUT /api/assets/{id}/metadata`, keys `curator.<kind>`) when the target key is allowed to write them. If that write is refused, the same records are stored in `deduction_asset_analysis`. The probe result is recorded below after implementation.
4. Tools call existing Immich and Gramps modules ([ADR-0001](./0001-server-side-immich-api.md), [ADR-0008](./0008-mcp-server.md)). They do not read the Immich database except `face_search`, read-only, for embedding distances ([ADR-0010](./0010-readonly-immich-face-search.md)). Snapshots do not hold vectors.
5. This phase does not accept hypotheses or write Immich people, faces, or Gramps people. The only Immich write is asset metadata for analyses, and only if the probe succeeds.

### Cache location (filled in during implementation)

- Probe of `PUT /api/assets/{id}/metadata` with the curator target key: **succeeded** (2026-11-21). The body must be `{ items: [{ key, value }] }` — a single `{ key, value }` object returns 400. `DELETE /api/assets/{id}/metadata/{key}` returned 204 and left no leftover key. Analyses are stored on the Immich asset as `curator.<kind>`. `deduction_asset_analysis` remains as a fallback if a later write is refused.

## Consequences

### Positive

- Tree elimination and co-occurrence run in memory after one snapshot.
- Reasoning survives MCP restarts.
- Analyses stay with the photograph when Immich accepts them.

### Negative / trade-offs

- The MCP process must be restarted to pick up code; snapshots rebuild on the next call (~2 s Immich, ~10 s Gramps at present size).
- A stale snapshot can miss a name typed in Immich until refresh.
- If Immich metadata writes fail, analyses live only in curator’s database.

## References

- [D-UC-001](../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-006](../use-cases/deduction/UC-006-record-question-and-testimony.md)
- [D-DES-004](../designs/deduction/DES-004-evidence-and-hypothesis-model.md), [D-DES-005](../designs/deduction/DES-005-image-dating-and-analysis-cache.md), [D-DES-006](../designs/deduction/DES-006-mcp-tool-specifications.md)
- [IP-2026-11-21-mcp-deduction-tools](../implementation-plans/IP-2026-11-21-mcp-deduction-tools.md)
