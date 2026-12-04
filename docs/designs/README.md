# Designs

UX, API integration, and component architecture. Written after use cases, before large implementation efforts.

## Contents

| Kind | Where |
|------|--------|
| UI shell / floorplan | [user-interface/floorplan.md](./user-interface/floorplan.md) |
| UI / wireframes | `DES-NNN-*.md` or `user-interface/` (markdown + links to Figma or screenshots) |
| API integration | Immich routes proxied under `src/app/api/` |
| Security | LAN binding, key storage, no client-side secrets |

## Template

```markdown
# DES-NNN: Title

**Traces to:** UC-NNN, US-NNN

## Goals / non-goals

## User interface

## Server / data flow

## Open questions
```

## Index

| ID | Title | Status |
|----|-------|--------|
| UI floorplan | [user-interface/floorplan.md](./user-interface/floorplan.md) | Draft |
| [DES-001](./DES-001-explore-demo-and-theme.md) | Explore demo + theme | Accepted |
| [DES-003](./DES-003-albums-list-and-share.md) | Albums list + share | Accepted |
| [DES-004](./DES-004-asset-curation-panel.md) | Asset curation RHS panel | Accepted |
| [DES-002](./DES-002-curator-identity-admin.md) | Curator operator/target Admin | Accepted |
| [DES-005](./DES-005-people-catalogue-and-panel.md) | People catalogue + asset panel | Accepted |
| [DES-006](./DES-006-asset-grid-query-bar.md) | Asset grid filter/sort/group | Accepted |
| [DES-007](./DES-007-tag-editor.md) | Tag editor (writes as the target) | Accepted |
| [DES-009](./DES-009-duplicate-metadata-merge.md) | Duplicate cards: description, faces, merge before delete | Accepted |
| [DES-010](./DES-010-postcard-pair-presentation.md) | Postcard pair: picture above writing | Draft |
| [DES-011](./DES-011-postcard-transcription-submission-design.md) | Postcard transcription and Gramps storage | Draft |
| [DES-012](./DES-012-person-name-convention.md) | Person name wrench | Draft |
| [DES-013](./DES-013-person-postcard-references-tab.md) | People RHS: postcard references tab | Draft |

Reviewer designs: [reviewer/](./reviewer/). Gramps integration designs: [gramps-integration/](./gramps-integration/) (`G-DES-001`, `G-DES-002`). Deduction designs (identifying people with the MCP server): [deduction/](./deduction/) (`D-DES-001`–`D-DES-010`).
