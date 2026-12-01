# IP-2026-11-21: Investigation findings view

**Traces to:** [D-US-004](../user-stories/deduction/US-004-review-investigation-findings.md), [D-UC-009](../use-cases/deduction/UC-009-review-investigation-findings.md), [D-DES-011](../designs/deduction/DES-011-investigation-findings-view.md), [D-DES-004](../designs/deduction/DES-004-evidence-and-hypothesis-model.md), [D-DES-006](../designs/deduction/DES-006-mcp-tool-specifications.md) §37–38  
**Status:** Done

## Goal

Give each investigation a short reference and a visit log. The agent opens and closes a session through MCP. Curator shows findings with Immich thumbnails and lets the operator add notes. No image bytes are stored.

## Prerequisites

- Investigations CRUD ([IP-2026-11-21-investigations-crud](./IP-2026-11-21-investigations-crud.md))
- `family_integration` on `127.0.0.1:5433`
- MCP unit `immich-curator-mcp`

## Tasks

1. `deduction_scope.ref`, `deduction_session`, nullable `session_id` on evidence, hypotheses, and questions. Backfill refs.
2. `start_session` and `end_session`. Stamp `session_id` from the open session. `get_scope` returns `ref`.
3. `GET /api/investigations/[id]/findings` and `POST .../notes`. Findings tab on the investigation modal.

## Verification

- [x] `npm test`; new files lint clean
- [x] Findings tab lists visits and evidence thumbnails; a note is stored as the operator
- [x] `start_session` returns a ref; evidence recorded in the visit is counted by `end_session`
- [x] Unauthenticated POST to the MCP server is 401
- [x] Curator `http://localhost:3000` still responds

## Out of scope

- Accept or reject from the findings view
- Hosting the charter as an MCP prompt
- Copying image bytes into `family_integration`
