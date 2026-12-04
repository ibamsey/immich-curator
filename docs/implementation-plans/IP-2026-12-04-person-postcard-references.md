# IP-2026-12-04: Person postcard references tab

**Traces to:** [DES-013](../designs/DES-013-person-postcard-references-tab.md), [DES-005](../designs/DES-005-people-catalogue-and-panel.md), [UC-014](../use-cases/UC-014-browse-people-in-shared-albums.md), [DES-011](../designs/DES-011-postcard-transcription-submission-design.md), [ADR-0001](../adr/0001-server-side-immich-api.md), [ADR-0007](../adr/0007-gramps-immich-integration.md), [ADR-0003](../adr/0003-tech-stack-and-engineering-practices.md)  
**Status:** Draft

## Goal

Ship the People RHS **References** tab ([DES-013](../designs/DES-013-person-postcard-references-tab.md)): graded attribution matching against a Postgres **`postcard_attribution_index`**, list + hover peek + Explore handoff on row click.

## Prerequisites

- `family_integration` Postgres applied (`db/family_integration.sql`, `FAMILY_INTEGRATION_DATABASE_URL`).
- Gramps + Immich reachable from curator (transcripts already stored per DES-011 for any visible hits).
- People workspace and UC-014 scope filter already deployed.
- Read [`.cursor/skills/immich-curator-cache-components/SKILL.md`](../../.cursor/skills/immich-curator-cache-components/SKILL.md) before touching `people-workspace` / routes (client fetch on tab select only; no new Suspense on `/curator/people` unless required).

## Phased tasks

Work in order. Complete verification for a phase before starting UI (phase 6).

---

### Phase 1 — Given-name short forms (data + refactor)

**Why first:** Matching tests depend on `expandGivenName`; keep one code path before attribution logic.

| # | Task | Files |
|---|------|--------|
| 1.1 | Copy inline `SHORT_FORMS` from [`parse-person-name.ts`](../../src/lib/people/parse-person-name.ts) into [`src/data/given-name-short-forms.json`](../../src/data/given-name-short-forms.json) (`_comment` for sources). | new JSON |
| 1.2 | Add [`given-name-short-forms.ts`](../../src/lib/people/given-name-short-forms.ts): `loadShortForms()`, `expandGivenName()` delegates here. | new + edit `parse-person-name.ts` |
| 1.3 | Add [`scripts/seed-given-name-short-forms.ts`](../../scripts/seed-given-name-short-forms.ts): optional CLI to merge catalogue given tokens from Immich people list into JSON (operator-run; document in script header). | new |
| 1.4 | Unit tests: loader merges JSON; existing `expandGivenName` behaviour unchanged (move or add tests next to `parse-person-name` / new test file). | `*.test.ts` |

---

### Phase 2 — Attribution matching (pure library)

| # | Task | Files |
|---|------|--------|
| 2.1 | [`attribution-lines.ts`](../../src/lib/postcards/attribution-lines.ts): split `sections.attribution` into normalised lines (drop `Not present`, blank, placeholder-only). | new |
| 2.2 | [`match-attribution-line.ts`](../../src/lib/postcards/match-attribution-line.ts): `parseAttributionLine(raw)` → `ParsedPersonName`; `matchAttributionLineToCandidate(query, candidate)` wrapping [`matchParsedNames`](../../src/lib/people/match-person-name.ts) plus **initial-only** rule from DES-013. | new |
| 2.3 | [`match-postcards-for-person.ts`](../../src/lib/postcards/match-postcards-for-person.ts): input `NameCandidate` + iterable index rows; per row score all lines; **dedupe** to best line per `pair_id`; sort by grade rank + posting date + pair id. Export `GRADE_RANK` reuse from `match-person-name` if needed. | new |
| 2.4 | [`person-name-candidate.ts`](../../src/lib/people/person-name-candidate.ts): `buildNameCandidateForImmichPerson(person, treePerson?)` — same field merge as DES-013 / `resolveName` (extract minimal shared logic; do not duplicate married-surname loop). | new |
| 2.5 | Tests in [`match-attribution-line.test.ts`](../../src/lib/postcards/match-attribution-line.test.ts): Lil/Lillian, initials, surname-only, `[Mum?]` no kinship match (deferred), uncertain person `?` excludes pattern-only, multi-line best wins. | new |

---

### Phase 3 — `postcard_attribution_index` (schema + store)

| # | Task | Files |
|---|------|--------|
| 3.1 | Add table to [`db/family_integration.sql`](../../db/family_integration.sql): | sql |
| | `pair_id text PRIMARY KEY` | |
| | `writing_asset_id uuid`, `picture_asset_id uuid` (nullable) | |
| | `sections jsonb NOT NULL` | |
| | `attribution_lines text[] NOT NULL DEFAULT '{}'` | |
| | `message_preview text NOT NULL DEFAULT ''` | |
| | `posting_date text`, `location text` | |
| | `indexed_at timestamptz NOT NULL DEFAULT now()` | |
| 3.2 | Apply on dartmoor as `integration_app` (same note as `postcard_transcription_attempts` in [IP-2026-12-02-postcard-transcription](./IP-2026-12-02-postcard-transcription.md)). | ops |
| 3.3 | [`src/lib/postcards/attribution-index.ts`](../../src/lib/postcards/attribution-index.ts): `upsertPostcardAttributionIndex(row)`, `listPostcardAttributionIndexRows()`, `deletePostcardAttributionIndex(pairId)` using [`familyIntegrationPool`](../../src/lib/gramps/db.ts). | new |
| 3.4 | [`message-preview.ts`](../../src/lib/postcards/message-preview.ts): first ~240 chars, ellipsise (shared by upsert). | new |
| 3.5 | [`resolve-postcard-pair-assets.ts`](../../src/lib/postcards/resolve-postcard-pair-assets.ts): given `pairId`, return `{ writingAssetId, pictureAssetId }` via filenames `card_{pairId}_r.jpg` / `_f.jpg`. Prefer warm [`deductionContext`](../../src/lib/deduction/context.ts) asset map; fallback `POST /api/search/metadata` in shared albums with bounded page size. | new |
| 3.6 | [`refresh-postcard-attribution-index.ts`](../../src/lib/postcards/refresh-postcard-attribution-index.ts): `refreshFromSections(pairId, sections, assetIds?)` — compute lines, preview, dates, upsert. | new |
| 3.7 | Unit tests for upsert round-trip (mock pool or integration test pattern used in `postcards/store` tests if any). | test |

---

### Phase 4 — Index refresh hooks (write path)

| # | Task | Files |
|---|------|--------|
| 4.1 | After successful Gramps write in [`storePostcardTranscript`](../../src/lib/gramps/postcards.ts), call `refreshFromSections` with `input.pairId`, `input.sections`, resolved asset ids (`input.assetId` → writing; resolve picture mate). | `gramps/postcards.ts` |
| 4.2 | Same after [`updatePostcardTranscript`](../../src/lib/gramps/postcards.ts). | same |
| 4.3 | [`PUT`](../../src/app/api/gramps/postcards/transcripts/route.ts) handler: refresh index after update (if not already inside `updatePostcardTranscript`). Single code path — prefer refresh inside gramps module only. | route |
| 4.4 | Postcard batch import ([`scripts/postcards`](../../scripts/postcards) / import path that calls `storePostcardTranscript`): already covered if hook is in `storePostcardTranscript`. | verify |
| 4.5 | **Backfill** CLI: `npm run postcards:index-backfill` — list Gramps sources with pair `abbrev`, `loadPostcardTranscripts`, resolve assets, upsert all. Idempotent. | new script + `package.json` |

---

### Phase 5 — API route

| # | Task | Files |
|---|------|--------|
| 5.1 | `GET /api/immich/people/[personId]/postcard-references` | new route |
| 5.2 | Resolve operator + [`getSharedAlbumIds`](../../src/lib/immich/shared-album-scope.ts); reject or empty if person not in shared scope (same semantics as people catalogue). | route |
| 5.3 | Load Immich person; optional Gramps link via existing person_links query; `buildNameCandidateForImmichPerson`. | route |
| 5.4 | `listPostcardAttributionIndexRows()` → `matchPostcardsForPerson` → JSON (`PostcardReferenceHit` from DES-013). | route |
| 5.5 | If index empty and Gramps configured: response `{ references: [], indexEmpty: true }` so UI can distinguish “no matches” vs “run backfill”. | route |
| 5.6 | Route test or handler test with mocked pool + fixed rows (optional but preferred). | test |

---

### Phase 6 — UI (People RHS)

| # | Task | Files |
|---|------|--------|
| 6.1 | Extend [`PersonRhsPanelView`](../../src/lib/people/person-rhs-panel.ts) with `"references"`; sessionStorage guard. | `person-rhs-panel.ts` |
| 6.2 | [`person-context-panel.tsx`](../../src/components/people/person-context-panel.tsx): fourth tab — **Mail** icon from `lucide-react`, `aria-label` / `title` “References”; subtitle when `panelView === "references"`. | edit |
| 6.3 | [`person-references-section.tsx`](../../src/components/people/person-references-section.tsx): fetch API when tab active (mount or `panelView === "references"`); skeleton; list rows; disabled click when `pictureAssetId` null. | new |
| 6.4 | Row hover → `onReferenceHover(PersonReferencePeek | null)`; row click → `onOpenInExplore(pictureAssetId, albumId)`. | new |
| 6.5 | [`person-reference-peek.tsx`](../../src/components/people/person-reference-peek.tsx): overlay on main canvas (mirror linked-face peek layout in [`people-workspace.tsx`](../../src/components/people/people-workspace.tsx)). | new + workspace |
| 6.6 | Transcript display: reuse labels from [`sections.ts`](../../src/lib/postcards/sections.ts); highlight `bestMatch.attributionLine`. | peek component |
| 6.7 | Keyboard: focus row shows peek; Escape clears (workspace listener, same as linked faces if present). | workspace |
| 6.8 | Empty states: no matches; `indexEmpty` → suggest backfill / no transcripts indexed. | section |

---

### Phase 7 — Documentation

| # | Task | Files |
|---|------|--------|
| 7.1 | [UC-014](../use-cases/UC-014-browse-people-in-shared-albums.md): References tab steps (icon, hover, Explore click). | doc |
| 7.2 | [floorplan](../designs/user-interface/floorplan.md): People panel row. | doc |
| 7.3 | Mark [DES-013](../designs/DES-013-person-postcard-references-tab.md) **Accepted** when shipped. | doc |

---

## Dependency graph

```mermaid
flowchart TD
  P1[Phase 1 short forms]
  P2[Phase 2 matching lib]
  P3[Phase 3 index schema]
  P4[Phase 4 refresh hooks]
  P5[Phase 5 API]
  P6[Phase 6 UI]
  P1 --> P2
  P2 --> P5
  P3 --> P4
  P4 --> P5
  P5 --> P6
  P4 --> P7backfill[postcards:index-backfill]
```

## Verification

### Automated

- [ ] `npm test` — new suites: `match-attribution-line`, attribution-lines, short-forms loader, matching dedupe sort.
- [ ] `npm run lint` on touched files (full lint may still have pre-existing hooks warnings elsewhere).

### Manual (dev: `npm run dev` or production build + systemd)

- [ ] Apply SQL for `postcard_attribution_index` on `family_postgres`.
- [ ] `npm run postcards:index-backfill` populates rows for existing Gramps transcripts.
- [ ] Pick person with known attribution match (e.g. Lillian / Lil): **References** tab lists one row per card; subtitle shows `via`.
- [ ] Hover: canvas peek shows writing image + transcript; matched attribution line emphasised.
- [ ] Click row: Explore opens **picture** asset; curation panel shows pair ([DES-010](../designs/DES-010-postcard-pair-presentation.md)).
- [ ] Person with no matches: empty copy.
- [ ] `PUT` transcript attribution change: re-open tab → match list updates (no Gramps source scan in network tab).
- [ ] Card with two matching attribution lines: single row, stronger grade.
- [ ] Tab icon visible with three text tabs; sessionStorage restores **references** view.

### Regression

- [ ] Photos / Linked faces / Gramps tabs unchanged.
- [ ] `expandGivenName` / MCP `resolve_name` behaviour unchanged for existing tests.

## Out of scope (this IP)

- Kinship attribution aliases (`Mum`, `Gran`).
- MCP `list_postcard_references` tool (noted in DES-013 as future).
- Matching in Message / Address sections.
- Confirming correspondence or writing Gramps links from the tab.
- E2E Playwright unless explicitly requested later.

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Index empty on first deploy | Document `postcards:index-backfill`; UI `indexEmpty` hint. |
| Asset ids missing after backfill | Row still lists; click disabled; backfill re-run after Immich ingest. |
| Full index scan per request | Table is small; optional per-person result cache later if needed. |
| Four tabs crowded | Icon-only References tab per DES-013 resolved decision. |

## Estimated touch summary

| Area | New | Modified |
|------|-----|----------|
| `db/` | table DDL | — |
| `src/data/` | `given-name-short-forms.json` | — |
| `src/lib/postcards/` | 6–8 modules | — |
| `src/lib/people/` | `person-name-candidate.ts` | `parse-person-name.ts`, `person-rhs-panel.ts` |
| `src/lib/gramps/` | — | `postcards.ts` |
| `src/app/api/` | `people/[personId]/postcard-references/route.ts` | — |
| `src/components/people/` | 2 components | `person-context-panel.tsx`, `people-workspace.tsx` |
| `scripts/` | backfill + seed | `package.json` |
| `docs/` | this IP | UC-014, floorplan, DES-013 status |