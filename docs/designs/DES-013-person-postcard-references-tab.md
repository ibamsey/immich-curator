# DES-013: Person postcard references (People RHS tab)

**Traces to:** [UC-014](./../use-cases/UC-014-browse-people-in-shared-albums.md), [DES-005](./DES-005-people-catalogue-and-panel.md), [DES-010](./DES-010-postcard-pair-presentation.md), [DES-011](./DES-011-postcard-transcription-submission-design.md), [D-DES-008](./deduction/DES-008-letters-and-postcards.md), [D-DES-009](./deduction/DES-009-names-and-transcription-conventions.md)  
**Status:** Draft

## Goals

- Add a **References** tab on the People route RHS panel when a **named person** is selected.
- Under the tab heading, show explanatory copy: **Possible linked correspondence**.
- List **postcards** (Immich `card_`* pairs with a stored Gramps transcript) where the **Attribution** section may name the selected person.
- Each row shows a **short preview of the message** (first lines, ellipsised).
- **Hover** a row: show the **writing-side image** with the **stored transcript** beneath it (message and other sections as stored; attribution line that matched is highlighted).
- Reuse the same **name matching** grades and short-form expansion as deduction `resolve_name`, but run **from person → attribution line** (inverse of resolving a caption name to a catalogue person).
- Maintain a **seedable short-form dictionary** (JSON on disk) prepopulated from catalogue given names plus common British English diminutives, merged at runtime with names already in Immich and optional investigation brief aliases.

## Non-goals (v1)

- **Confirming** a correspondence or writing a person link to Gramps or Immich from this tab (read-only discovery).
- Matching names in **Message**, **Address**, or **Other handwriting** (attribution only; message mentions stay `find_mentions` / Investigations).
- Resolving **kinship-only** attribution (`Mum`, `Grandma`, `Dad`) to a person. **Deferred** until Investigations or a manual alias map exists.
- Full-text search across all postcard fields in the panel.
- Showing postcards that have **no** Gramps transcript yet (no attribution text to match).
- Operator-only Gramps env: if Gramps is unavailable, the tab shows a short explanation and an empty state.

## User interface

### Tab chrome

Extend the person RHS tab list in [`person-context-panel.tsx`](../../src/components/people/person-context-panel.tsx):

| Tab | `PersonRhsPanelView` id | Subtitle under person name |
|-----|-------------------------|----------------------------|
| Photos | `photos` | (unchanged) |
| Linked faces | `faces` | (unchanged) |
| Gramps | `gramps` | (unchanged) |
| **References** | `references` | Possible link correspondence |

Persist the selected tab in [`person-rhs-panel.ts`](../../src/lib/people/person-rhs-panel.ts) (`sessionStorage`, same key).

Four tabs on a narrow panel: the References tab shows a **Mail** (or equivalent correspondence) **icon** in the pill row; `aria-label` and tooltip **References**. Same pattern as compact icon tabs elsewhere in curator if one exists; otherwise icon + no text label at 11px pill width.

### References tab body

```text
Possible link correspondence

Postcards whose sign-off may name this person. Attribution
lines are matched with short forms and partial names. This
does not confirm who wrote the card.

┌─────────────────────────────────────────┐
│ 12 May 1934 · Paignton                  │  ← posting date + location when known
│ Just a line to say we got home safe…    │  ← message preview (2–3 lines max)
│ Match: Lil · short form of Lillian        │  ← best attribution hit for this person
└─────────────────────────────────────────┘
…
```

| Element | Behaviour |
|---------|-----------|
| Empty state | “No postcard attribution matches this person yet.” If Gramps has no postcard sources, say transcripts are not loaded. |
| Loading | Skeleton rows; fetch only when the tab is first selected (not on every person select). |
| Sort | Descending **match grade** (`exact` → `partial`), then **posting date** when parseable, then pair id. |
| Row click | **Explore handoff** on the **picture** asset: `/explore?assetId={pictureAssetId}&albumId={resolved}` so the curation panel stacks picture above writing ([DES-010](./DES-010-postcard-pair-presentation.md)). Use the same shared-album resolution as UC-014 Photos tab. Hover still shows the canvas peek; click navigates (peek closes). |

### Hover preview

Attribution matching needs more context than the RHS width allows. Reuse the **main-canvas overlay** pattern from linked faces ([DES-005](./DES-005-people-catalogue-and-panel.md) § Linked faces fast browse):

```mermaid
flowchart LR
  RHS[References list row hover]
  RHS --> Peek[Floating card over main canvas]
  Peek --> Img[Writing side proxy image]
  Peek --> Tx[Transcript sections below image]
```

- Parent [`people-workspace.tsx`](../../src/components/people/people-workspace.tsx) holds `referencePeek` state (pair id, message asset id, sections, matched line).
- [`PersonReferencesSection`](../../src/components/people/person-references-section.tsx) calls `onReferenceHover` on pointer enter/leave.
- Peek card: max width ~min(28rem, 45vw), max height ~70vh, scrollable transcript block.
- Image: `GET /api/immich/assets/{writingAssetId}/thumbnail` or original proxy (same as grid).
- Transcript: render sections with existing [`TRANSCRIPT_FIELD_LABELS`](../../src/lib/postcards/sections.ts); **Message** first; **Attribution** with the matching line emphasised (`mark` or left border).
- Do **not** open full `AssetPreviewModal` on hover (browse-only, like linked-face peek).

Keyboard: row `focus` shows the same peek; `Escape` clears peek.

## Matching rules

### Inputs

| Input | Source |
|-------|--------|
| Selected person | Immich `GET /api/people/{id}` name; parse with [`parsePersonName`](../../src/lib/people/parse-person-name.ts). |
| Tree enrichment | When `family_integration.person_links` exists, add Gramps primary and alternate given names and surnames to the **candidate** ([`resolveName`](../../src/lib/deduction/names.ts) already merges tree fields). |
| Postcard corpus | Rows in **`postcard_attribution_index`** (materialised from Gramps transcripts per [DES-011](./DES-011-postcard-transcription-submission-design.md)). |
| Attribution lines | `sections.attribution` split on newlines; drop empty, `Not present`, and lines that are only transcription placeholders. |

### Per-line normalisation (query side)

Each attribution line becomes a **query** for [`matchParsedNames`](../../src/lib/people/match-person-name.ts):

1. **Trim** and strip outer transcription wrappers: `[Name?]` → inner `Name?` → treat `?` as in D-DES-009 (uncertain letter or doubtful name), not as catalogue `???`.
2. **Do not** expand short forms on the card side (DES-011 prompt: “Do not expand a short name into a full name”).
3. **Parse** with `parsePersonName(line)` using `bareBracket: "nickname"` for a lone bracketed pet name when appropriate.
4. **Initial-only** line `J.` or `J`: if the line is a single initial token, set query given `[J]` and treat as **partial** match when person’s given names share that initial (documented extension in [`match-attribution-line.ts`](../../src/lib/postcards/match-attribution-line.ts)).
5. **Surname-only** line (e.g. `Bamsey` when the card lists three given names above): match when query has surname only and equals person surname (grade **partial**); suppress if more than one shared-album person shares that surname unless accompanied by a unique initial elsewhere on the same card (v1: show with grade **partial** and subtitle “common surname”).

### Candidate construction (person side)

Build `NameCandidate` from the selected person:

```typescript
{
  given: [...immich.given, ...immich.middle, ...tree.given],
  surname: immich.surname ?? tree.surname,
  birthSurname: immich.birthSurname ?? tree.birthSurname,
  nicknames: [...immich.nicknames, ...briefAliases],
  marriedSurnames: from tree spouses (same as resolveName),
}
```

### Grade threshold

Include a card when **any** attribution line yields a match with grade ≥ `partial`, or **initial-pattern** match as above.

**One row per postcard.** When several attribution lines match the same person on one card, keep the **best** line only (highest grade, then longest `via` tie-break). Other matching lines are omitted from the list; the subtitle and peek highlight use that best line.

Sort rows by best line’s grade. Store `via` string from `NameMatch` for the subtitle (“`Lil` is a short form of `Lillian`”).

Exclude lines that match **only** as `pattern` on wildcards when the person’s name also contains `?` (same caution as D-DES-009: do not treat uncertain catalogue names as firm hits).

### Overlap with MCP tools

| Tool | Relationship |
|------|----------------|
| `resolve_name` | Same `matchParsedNames` + `expandGivenName`; references tab fixes **person** and scans **attribution**. |
| `find_mentions` | Substring search in descriptions and cached full transcript text; broader, not attribution-aware. References tab is **structured** and **graded**. |

Future: optional MCP `list_postcard_references(personId)` wrapping the same library function for agents.

## Given-name short forms (data file)

Today [`SHORT_FORMS`](../../src/lib/people/parse-person-name.ts) is an inline `Record` used by `expandGivenName`. This feature **extracts** that data to a seedable file and adds **family-specific** entries.

### File layout

| Path | Role |
|------|------|
| [`src/data/given-name-short-forms.json`](../../src/data/given-name-short-forms.json) | Canonical map: **lowercase short form → array of full given names** (same shape as today’s `SHORT_FORMS`). |
| [`src/lib/people/given-name-short-forms.ts`](../../src/lib/people/given-name-short-forms.ts) | `loadShortForms()`: read JSON + merge **runtime** entries. |
| [`scripts/seed-given-name-short-forms.ts`](../../scripts/seed-given-name-short-forms.ts) | Regenerate JSON from catalogue + web reference list (operator-run, not on every build). |

### Seed content strategy

1. **Preserve** existing inline entries when creating the JSON (Ned, Lil, Geoff, Fred, …).
2. **Catalogue sweep**: for each distinct **given** token from named Immich people (compliance parser), ensure the token and common diminutives appear either as keys or values (e.g. `Margery` → add `Marge`, `Maggie` if missing).
3. **Research pass**: add standard British English diminutives from a checked reference (e.g. behindthename / genealogical nickname lists)—document sources in a comment block at the top of the JSON (`"_comment"` key ignored by loader).
4. **Investigation brief** (optional): `deduction_scope.brief.names` aliases merged at runtime only (not written back to JSON).

### Reverse index

`buildGivenToShortForms(map)` for UI copy (“matched `Chris` as short form of `Christopher`”) and for debugging seed gaps.

### Tests

- Port existing matching tests that depend on `expandGivenName`.
- New cases in [`match-attribution-line.test.ts`](../../src/lib/postcards/match-attribution-line.test.ts): multi-line attribution, initials, `[Mum?]` excluded, Lil/Lillian, surname-only, uncertain person name excluded.

## Server / data flow

```mermaid
sequenceDiagram
  participant UI as PersonReferencesSection
  participant API as GET .../people/id/postcard-references
  participant Match as matchPostcardsForPerson
  participant PG as postcard_attribution_index
  participant Immich as asset ids on index rows

  UI->>API: personId
  API->>Match: parsed person + link row
  Match->>PG: all rows (or prefix filter)
  Note over Match: score attribution lines in memory
  Match->>Immich: writing/picture asset ids from index
  Match-->>API: ranked deduped hits
  API-->>UI: references[]
```

### Route

`GET /api/immich/people/{personId}/postcard-references`

Response:

```typescript
type PostcardReferenceHit = {
  pairId: string;
  writingAssetId: string | null;
  pictureAssetId: string | null;
  postingDate: string | null; // from sections.postingDate when not unknown
  location: string | null;
  messagePreview: string;
  sections: TranscriptSections;
  bestMatch: {
    attributionLine: string;
    grade: NameMatchGrade;
    via: string;
  };
};
```

- **Auth**: target key, shared-album scope (person must appear in UC-014 catalogue).
- **Caching**: short TTL optional on the ranked result per `personId`; primary corpus read is the Postgres index (cheap).

### Postcard attribution index (materialised view)

Matching reads a **curator Postgres** table maintained when transcripts change—not a live Gramps source scan on each tab open.

| Column | Purpose |
|--------|---------|
| `pair_id` | Primary key; `YYYY-MM-DD_HH-mm-ss` |
| `writing_asset_id` | Immich asset for `card_{pair_id}_r.jpg` |
| `picture_asset_id` | Immich asset for `card_{pair_id}_f.jpg` |
| `sections` | JSONB: full [`TranscriptSections`](../../src/lib/postcards/sections.ts) |
| `attribution_lines` | `text[]` normalised lines used for matching (denormalised from `sections.attribution`) |
| `message_preview` | First ~240 chars of message for list rows |
| `posting_date` | From sections when not `unknown` |
| `location` | From sections when not `Not present` |
| `indexed_at` | When this row was last written |

**Refresh triggers** (upsert one row per pair):

- After Gramps transcript **create/update** ([`updatePostcardTranscript`](../../src/lib/gramps/postcards.ts), `PUT /api/gramps/postcards/transcripts`, batch import from DES-011).
- Backfill migration/script: walk Gramps sources with pair `abbrev`, resolve Immich asset ids once, populate table.

**Read path:** `matchPostcardsForPerson` loads all index rows (or streams them); scores each `attribution_lines` entry against the person; returns deduped hits with `sections` and asset ids from the row. No Gramps HTTP on the hot path.

**Immich asset resolution** happens at **index write** time: deduction snapshot or filename search when the transcript is saved. If an asset id is missing, the row is still stored (message/attribution usable); list row click to Explore is disabled until ids are filled on a later backfill.

Gramps remains the **authoritative store** for transcript text ([DES-011](./DES-011-postcard-transcription-submission-design.md)); the index is a **materialised view** for fast attribution matching and UI fields.

## Client components

| Component | Role |
|-----------|------|
| `person-references-section.tsx` | Fetch route; list rows; hover callbacks; row click → Explore |
| `person-reference-peek.tsx` | Canvas overlay: image + transcript |
| `people-workspace.tsx` | Mount peek; wire hover state |

## Documentation and traceability follow-ups

| Artifact | Action |
|----------|--------|
| [UC-014](./../use-cases/UC-014-browse-people-in-shared-albums.md) | Add step: **References** tab behaviour |
| [DES-005](./DES-005-people-catalogue-and-panel.md) | Add fourth tab row in layout table; link here |
| [floorplan](./user-interface/floorplan.md) | People panel row: postcard references |
| Implementation plan | [IP-2026-12-04-person-postcard-references](../implementation-plans/IP-2026-12-04-person-postcard-references.md) |

## Resolved decisions

| # | Topic | Decision |
|---|--------|----------|
| 1 | Kinship attribution (`Mum`, `Gran`, …) | **Defer** |
| 2 | Corpus indexer | **`postcard_attribution_index`** in Postgres; refresh on transcript PUT / import |
| 3 | Narrow tab bar | **Icon** tab (tooltip / `aria-label` “References”) |
| 4 | Row click | **Explore handoff** on picture asset |
| 5 | Multiple lines same card | **Deduped list** — one row per card, best attribution match only |

## Acceptance checks

- Select **Lillian Bamsey** (or any person with known `Lil` attribution on a stored card): References tab lists that card; hover shows writing image and transcript; match subtitle cites short form.
- Person with no attribution matches: empty state copy.
- Person with `?` in catalogue name: no spurious **pattern-only** matches.
- Gramps env missing: tab explains unavailable Gramps transcripts.
- `sessionStorage` restores **References** tab when returning to People.
- Row click opens Explore on the postcard **picture** side with pair panel.
- Same card with two matching attribution lines appears **once** with the stronger match.
- After transcript PUT, index row updates and References tab sees new/changed matches without Gramps list scan.
- `npm run lint` and unit tests for `match-attribution-line`, index refresh, and short-form loader.