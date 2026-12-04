# immich-curator documentation

Documentation for the LAN sidecar that curates a configured **curator target** library via the Immich API (target API key server-side only; **operator** and **target** per [ADR-0002](./adr/0002-curator-operator-and-target.md)).

## Agentic workflow (read in this order)

When planning or implementing features, follow the chain below. **Do not skip ahead** to code without the preceding artifact unless the user explicitly waives it.

| Step | Folder | Purpose |
|------|--------|---------|
| 1 | [user-stories](./user-stories/) | Who wants what and why (narrative, acceptance in plain language). Curator stories in this folder; Reviewer stories in [user-stories/reviewer/](./user-stories/reviewer/); Gramps integration stories in [user-stories/gramps-integration/](./user-stories/gramps-integration/); Deduction stories in [user-stories/deduction/](./user-stories/deduction/) |
| 2 | [use-cases](./use-cases/) | Actors, flows, pre/postconditions (structured behaviour) |
| 3 | [designs](./designs/) | UX, API boundaries, data flow, component sketches |
| 4 | [adr](./adr/) | Architecture Decision Records (durable “why we chose X”) |
| 5 | [implementation-plans](./implementation-plans/) | Phased tasks, files, verification checks before merge |

Later steps may reference earlier ones by ID (e.g. `US-001`, `UC-003`, `ADR-0002`, `IP-2026-11-03-album-queue`).

## Naming conventions

| Type | Pattern | Example |
|------|---------|---------|
| User story (Curator) | `US-NNN-short-slug.md` | `US-001-ian-edit-description.md` |
| User story (Reviewer) | `user-stories/reviewer/US-NNN-short-slug.md` with ID `R-US-NNN` | `R-US-001` |
| User story (Gramps integration) | `user-stories/gramps-integration/US-NNN-short-slug.md` with ID `G-US-NNN` | `G-US-001` |
| User story (Deduction) | `user-stories/deduction/US-NNN-short-slug.md` with ID `D-US-NNN` | `D-US-001` |
| Use case (Curator) | `UC-NNN-short-slug.md` | `UC-001-browse-album-queue.md` |
| Use case (Reviewer) | `use-cases/reviewer/` with ID `R-UC-NNN` | `R-UC-001` |
| Use case (Gramps integration) | `use-cases/gramps-integration/` with ID `G-UC-NNN` | `G-UC-001` |
| Use case (Deduction) | `use-cases/deduction/` with ID `D-UC-NNN` | `D-UC-001` |
| Design (Curator) | `DES-NNN-short-slug.md` or topic folder | `DES-001-album-queue-ui.md` |
| Design (Reviewer) | `designs/reviewer/` with ID `R-DES-NNN` | `R-DES-001` |
| Design (Gramps integration) | `designs/gramps-integration/` with ID `G-DES-NNN` | `G-DES-001` |
| Design (Deduction) | `designs/deduction/` with ID `D-DES-NNN` | `D-DES-001` |
| ADR | `NNNN-title-with-dashes.md` | `0001-server-side-immich-api.md` |
| Implementation plan | `IP-YYYY-MM-DD-slug.md` | `IP-2026-11-03-scaffold-api-client.md` |

Use lowercase slugs with hyphens. Keep one primary topic per file.

## Related repositories

| Path | Role |
|------|------|
| [`../immich`](../immich) | Immich server ops, import scripts, `.env` API keys |
| [`../immich/docs/immich-curation-app.md`](../immich/docs/immich-curation-app.md) | Deployment context on dartmoor |

External: [Immich API](https://docs.immich.app)

## Status

Curator: user stories US-001–US-006; use cases UC-001–UC-020. [ADR-0008](./adr/0008-mcp-server.md) is the LAN MCP server (`find_people` at `http://10.0.2.77:3020/mcp`). Reviewer: [R-US-001](./user-stories/reviewer/US-001-geoff-reviews-photos.md) / [R-UC-001](./use-cases/reviewer/UC-001-select-view-edit-photo.md). Gramps integration: [G-US-001](./user-stories/gramps-integration/US-001-building-a-persons-record.md), [G-UC-001](./use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-007](./use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md), [ADR-0007](./adr/0007-gramps-immich-integration.md) (Accepted). Deduction (identifying people through the MCP server): [D-US-001](./user-stories/deduction/US-001-identify-people-from-cursor.md)–[D-US-004](./user-stories/deduction/US-004-review-investigation-findings.md), [D-UC-001](./use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-009](./use-cases/deduction/UC-009-review-investigation-findings.md), designs [D-DES-001](./designs/deduction/DES-001-problem-and-approach.md)–[D-DES-011](./designs/deduction/DES-011-investigation-findings-view.md), [ADR-0009](./adr/0009-deduction-indexes-and-ledger.md), [ADR-0010](./adr/0010-readonly-immich-face-search.md) (read-only Immich `face_search`), [IP-2026-11-21-mcp-deduction-tools](./implementation-plans/IP-2026-11-21-mcp-deduction-tools.md) (tiers 1 and 2; In progress), [IP-2026-11-21-find-similar-faces](./implementation-plans/IP-2026-11-21-find-similar-faces.md), [IP-2026-11-21-investigations-crud](./implementation-plans/IP-2026-11-21-investigations-crud.md). Postcard pairs in Explore: [DES-010](./designs/DES-010-postcard-pair-presentation.md), [IP-2026-12-02-postcard-pair-presentation](./implementation-plans/IP-2026-12-02-postcard-pair-presentation.md). Add a person from the people grid: [IP-2026-12-04-gramps-add-from-people-grid](./implementation-plans/IP-2026-12-04-gramps-add-from-people-grid.md). Person-name wrench check: [DES-012](./designs/DES-012-person-name-convention.md) (Draft).
