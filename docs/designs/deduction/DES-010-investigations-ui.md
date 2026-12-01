# D-DES-010: Investigations card grid and editor

**Traces to:** [D-US-002](../../user-stories/deduction/US-002-manage-investigations-in-curator.md), [D-UC-007](../../use-cases/deduction/UC-007-manage-investigations.md)

## Goals / non-goals

**Goals**

- Add **Investigations** to Curator left nav.
- List `deduction_scope` as cards; open a near-full-screen modal to create or edit the brief.
- Persist CRUD through Route Handlers to `family_integration`.

**Non-goals**

- Editing evidence, hypotheses, or questions in this slice. Reviewing findings (thumbnails, sessions, operator notes) is [D-DES-011](./DES-011-investigation-findings-view.md), which adds a Findings tab to this modal.
- Replacing MCP `set_scope` / `get_scope` ([D-DES-006](./DES-006-mcp-tool-specifications.md)).
- Computing live in-scope counts on every card (those need snapshots). Cards show stored brief fields and ledger counts.

## User interface

**Nav:** `Investigations` → `/curator/investigations`, after People. Icon: Sherlock (Lucide `HatGlasses`).

**Canvas:** Responsive card grid (`minmax(280px)`). Each card shows title, active badge, date window, family surnames, place names, evidence / hypothesis / question counts, a notes excerpt, and updated date. A **New investigation** control sits above the grid.

**Selection:** Click a card (or `?id=`). Dialog uses the shared primitive, sized to the viewport (inset ~0.75rem), not the small confirm dialog. Header: title + close. Body: scrollable sections matching the [scope brief template](./scope-brief-template.md). Footer: Delete, Set active, Close, Save.

**Fields (editable):** title; dates from/to; notes; families (surname, anchors); places (name, includes); collection tags / album ids / asset ids; custodians; correspondence; names (`typedBy`, known forms, convention notes); exclude; policy.

**Shell:** App shell without an RHS panel. Unsaved close uses `ConfirmDialog`.

## Server / data flow

| Method | Path | Behaviour |
|--------|------|-----------|
| GET | `/api/investigations` | List with ledger counts |
| POST | `/api/investigations` | Create; optional `activate` |
| GET | `/api/investigations/[id]` | One row |
| PUT | `/api/investigations/[id]` | Update brief and/or `activate` |
| DELETE | `/api/investigations/[id]` | Null `scope_id` on ledger children, then delete |

`saveScope` (MCP) still inserts a new active row. `loadActiveScope` reads Postgres each time so UI and MCP stay aligned.

Page: sync `page.tsx` + Suspense + `investigations-data.tsx` (`connection()`, `loadShellContext()`, `searchParams`) per the cache-components skill.

## Open questions

- Whether cards should later show snapshot selection counts (assets, tree people). Deferred until a cached overview is cheap enough for the list.
