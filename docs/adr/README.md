# Architecture Decision Records (ADRs)

Durable decisions for immich-curator. Format inspired by [Michael Nygard’s ADR](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

## Index

| ADR | Title | Status |
|-----|-------|--------|
| [0001](./0001-server-side-immich-api.md) | Server-side Immich API | Accepted |
| [0002](./0002-curator-operator-and-target.md) | Curator operator and target (configurable users) | Accepted |
| [0003](./0003-tech-stack-and-engineering-practices.md) | Tech stack and engineering practices (agents) | Accepted |
| [0004](./0004-computed-asset-metadata-fields.md) | Computed asset metadata fields | Accepted |
| [0005](./0005-two-spas-path-prefixes.md) | Two SPAs, path prefixes, nginx landing | Accepted |
| [0006](./0006-gateway-auth-vs-immich-actor.md) | Google gateway vs Immich target actor | Accepted |
| [0007](./0007-gramps-immich-integration.md) | Gramps and Immich integration | Accepted |
| [0008](./0008-mcp-server.md) | LAN MCP server for Immich and Gramps | Accepted |
| [0009](./0009-deduction-indexes-and-ledger.md) | Deduction indexes and ledger storage | Accepted |
| [0010](./0010-readonly-immich-face-search.md) | Read-only Immich `face_search` for embedding distances | Accepted |
| [0000](./0000-template.md) | ADR template | — |

## Workflow

1. Propose ADR as `NNNN-short-title.md` with **Status: Proposed**.
2. Review (human or agent); set **Accepted** when implementation may proceed.
3. If superseded, set **Superseded by ADR-XXXX**; do not delete old ADRs.

New ADRs should be referenced from affected implementation plans.
