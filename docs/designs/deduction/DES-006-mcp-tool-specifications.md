# D-DES-006: MCP tool specifications

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md), [D-US-003](../../user-stories/deduction/US-003-compare-faces-by-distance.md), [D-UC-001](../../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-008](../../use-cases/deduction/UC-008-find-similar-faces.md). Server: [ADR-0008](../../adr/0008-mcp-server.md), [ADR-0009](../../adr/0009-deduction-indexes-and-ledger.md), [ADR-0010](../../adr/0010-readonly-immich-face-search.md).

## Goals / non-goals

**Goals**

- Specify the tools an agent needs to identify people: what each is for, its inputs, its outputs, and the calls behind it.
- Cover photographs in Immich and, when they arrive, letters and postcards in Gramps ([D-DES-008](./DES-008-letters-and-postcards.md)).
- Keep answers small enough for a model to read, and precise enough to cite as evidence.
- Make the only route to a write an accepted hypothesis.

**Non-goals**

- Final schemas. Field names here are the intended shape; the development plan fixes them in Zod, as `find_people` does.
- A tool for every API endpoint. Tools answer identification questions; they do not mirror the APIs.

## Design

### Conventions

| Matter | Rule |
|--------|------|
| Registration | In `src/mcp/server.ts`, one handler module per group under `src/mcp/tools/`. Logic lives in `src/lib/deduction/` with Vitest tests, as `src/lib/people/find-people.ts` does. |
| Names | `snake_case` verbs: `get_`, `list_`, `search_`, `find_`, `rank_`, `match_`, `save_`, `record_`, `propose_`, `check_`, `decide_`, `apply_`. |
| Identifiers | Immich UUIDs for assets, faces and people. Gramps people accept a Gramps ID (`I0101`) or a handle; answers give both. A document is a Gramps media or source handle, or the Immich asset of a postcard's picture side. |
| Person names | Every Immich name in an answer comes with its parsed form ([D-DES-009](./DES-009-names-and-transcription-conventions.md)): `name` as typed, and `parsed` with given names, surname, maiden name, nicknames, unknown and uncertain parts. Tools compare parsed names, never raw text. |
| Transcribed text | Returned as written, with its uncertainty marks. Tools that search text ignore the marks when matching and report them in the result. |
| Scope | Read tools apply the active brief unless `ignoreScope: true`. Answers state the scope used. |
| Size | Lists default to 20 items, maximum 100, with `cursor` for more. `detail: "summary" | "full"` where an object can be large. |
| Images | Only `get_asset_image` returns images, for photographs and for document pages. Other tools return identifiers. |
| Answers | Structured content plus the same as text, as `find_people` does. Each answer carries `caveats` where a known limitation applies. |
| Errors | `isError: true` with a message that says what to change. |
| Annotations | Read tools: `readOnlyHint: true`. Ledger and cache tools: not read-only, not destructive, idempotent where stated. `apply_hypothesis` and `undo_application`: `destructiveHint: true`. |
| Indexes | The server keeps in memory an index of assets, faces and people (Immich) and a snapshot of people, families, events and places (Gramps). Each answer includes `indexedAt`. `refresh: true` rebuilds. Building takes about two seconds for Immich and about ten for Gramps at present size. |
| Privacy | Tree people marked private are returned with names only when the brief allows. |

### Summary

| # | Tool | Group | Writes | Tier |
|---|------|-------|--------|------|
| 1 | `get_scope` | Scope | No | 1 |
| 2 | `set_scope` | Scope | Ledger | 1 |
| 3 | `get_collection_overview` | Scope | No | 1 |
| 4 | `search_assets` | Photographs | No | 1 |
| 5 | `get_asset_dossier` | Photographs | No | 1 |
| 6 | `get_asset_image` | Photographs | No | 1 |
| 7 | `find_related_assets` | Photographs | No | 2 |
| 8 | `list_unknown_faces` | Faces and people | No | 1 |
| 9 | `rank_people_for_face` | Faces and people | No | 1 |
| 10 | `get_person_dossier` | Faces and people | No | 1 |
| 11 | `get_cooccurrence` | Faces and people | No | 2 |
| 12 | `find_similar_faces` | Faces and people | No | 4 |
| 12b | `cluster_unknown_faces` | Faces and people | No | 4 |
| 13 | `find_people` (exists) | Faces and people | No | Done |
| 14 | `search_tree_candidates` | Tree | No | 1 |
| 15 | `get_family` | Tree | No | 1 |
| 16 | `get_relationship` | Tree | No | 2 |
| 17 | `match_family_composition` | Tree | No | 2 |
| 18 | `find_tree_events` | Tree | No | 2 |
| 19 | `save_asset_analysis` | Cache | Immich asset metadata | 2 |
| 20 | `get_reference` | Cache | No | 2 |
| 21 | `save_reference` | Cache | Ledger | 2 |
| 22 | `record_evidence` | Ledger | Ledger | 2 |
| 23 | `propose_hypothesis` | Ledger | Ledger | 2 |
| 24 | `check_hypothesis` | Ledger | No | 2 |
| 25 | `list_hypotheses` | Ledger | No | 2 |
| 26 | `decide_hypothesis` | Ledger | Ledger | 3 |
| 27 | `ask_question` | Ledger | Ledger | 2 |
| 28 | `list_questions` | Ledger | No | 2 |
| 29 | `apply_hypothesis` | Writes | Immich, Gramps, links | 3 |
| 30 | `undo_application` | Writes | Immich, Gramps, links | 3 |
| 31 | `resolve_name` | Names and documents | No | 1 |
| 32 | `find_mentions` | Names and documents | No | 2 |
| 33 | `search_documents` | Names and documents | No | 5 |
| 34 | `get_document_dossier` | Names and documents | No | 5 |
| 35 | `save_document_transcript` | Names and documents | Gramps note, draft only | 5 |
| 36 | `save_document_reading` | Names and documents | Ledger | 5 |
| 37 | `start_session` | Ledger | Ledger | 2 |
| 38 | `end_session` | Ledger | Ledger | 2 |

Tiers suggest a build order. Tier 1 lets an agent investigate and report in chat. Tier 2 adds memory and the stronger reasoning tools. Tier 3 adds decisions and writes. Tier 4 is embedding distances ([ADR-0010](../../adr/0010-readonly-immich-face-search.md)). Tier 5 waits for the first letters to be scanned. `resolve_name` and `find_mentions` are useful before then, on Immich names and photograph captions.

Thirty-eight tools is more than some clients load from one server. Two ways to stay within a cap:

- Merge: `get_reference` into the dossiers, `list_questions` into `list_hypotheses`, `get_family` into `get_person_dossier`, `search_documents` into `search_assets` with a `kind` filter.
- Split: publish the tier 5 tools at a second path on the same process, connected only when working on letters.

---

## Scope

### 1. `get_scope`

Returns the active brief and what it selects.

- **Input:** none.
- **Output:** `scope` (the brief, see [scope-brief-template.md](./scope-brief-template.md)), `selects: { assets, faces, immichPeople, treePeople, treeFamilies, documents }` as counts, `warnings` (for example a place name that matches nothing in the tree).
- **Backed by:** `deduction_scope`; the indexes.

### 2. `set_scope`

Creates or replaces the active brief.

- **Input:** `title`; `families: [{ surname, anchors: [grampsId] }]`; `places: [{ name, includes: [text] }]`; `dates: { from, to }`; `collections: { albumIds, tagValues, assetIds }`; `custodians: [{ container, keptBy, annotatedBy }]`; `correspondence: { include, documentTags, knownCorrespondents: [grampsId], keptBy, transcripts }`; `names: { typedBy, bareBracket, trailingQuestionMark, knownForms: [{ form, person }] }`; `exclude: { assetIds, personIds, maxFacesPerAsset }`; `policy: { livingPeople, letters, privatePeople, externalImageUpload, createTreeRecordsFor }`; `notes`.
- **Output:** as `get_scope`.
- **Notes:** idempotent. Every field optional except `title`; an empty brief means the whole library. `names.bareBracket` and `names.trailingQuestionMark` tell the name parser how to read the two ambiguous marks ([D-DES-009](./DES-009-names-and-transcription-conventions.md)); `names.knownForms` are saved as particular `name-form` references.

### 3. `get_collection_overview`

Orientation and progress.

- **Input:** none.
- **Output:**
  - `assets`: total; by face count band; by state (`all-named`, `partly-named`, `none-named`, `no-faces`); with description; with each cached analysis; with an accepted date window.
  - `faces`: total; on named people; in clusters; isolated; manual.
  - `people`: named; clusters; linked to the tree; with a birth date.
  - `ledger`: evidence items; hypotheses by status; open questions.
  - `topUnknowns`: the ten clusters or faces with the highest expected value (see `list_unknown_faces`).
  - `documents`: letters and postcards in Gramps; with a transcript, by status; with a reading; with writer and recipient identified.
  - `hygiene`: likely duplicate names; names with unknown or uncertain parts; names the parser could not read cleanly; unpaired reverses; duplicate groups.
- **Backed by:** the indexes; `POST /api/search/statistics`; ledger counts.

---

## Photographs

### 4. `search_assets`

Finds photographs by any combination of filters.

- **Input:**
  - `text`: words in the description or cached transcription.
  - `smartQuery`: a description of the scene ("wedding group outside a church").
  - `similarToAssetId`: visually similar photographs.
  - `personIds`, `withoutPersonIds`; `tagValues`; `albumIds`.
  - `faceCount: { min, max }`; `state`: `all-named` | `partly-named` | `none-named` | `no-faces`.
  - `printSizeMm: { width, height, tolerance }`; `container` (pouch tag); `scanSession`.
  - `window: { from, to }`: overlaps the cached date window; `undated: true`.
  - `hasDescription`; `missingAnalysis`: a kind, for finding photographs not yet read.
  - `limit`, `cursor`.
- **Output:** `items: [{ assetId, fileName, descriptionSnippet, faces: { total, named, cluster, isolated }, namedPeople: [name], printSizeMm, container, window, tags }]`, `total`, `nextCursor`.
- **Backed by:** `POST /api/search/metadata` (`description`, `personIds`, `tagIds`, `albumIds`); `POST /api/search/smart` (`query`, `queryAssetId`); the index for face counts, state, print size, window.
- **Notes:** Immich capture dates are scan dates and are never returned as dates. Batch tags (`import/scanner/…`, `{immich-go}/…`) are omitted from `tags`.

### 5. `get_asset_dossier`

Everything known about one photograph.

- **Input:** `assetId`; `detail`.
- **Output:**
  - `asset`: file name, description, pixel size, print size in mm with the resolution assumed, tags, albums.
  - `provenance`: container; scan session and position; the two photographs scanned before and after; duplicate group; paired reverse or front.
  - `faces: [{ faceId, number, box, widthPx, source, state, person: { id, name, treeLink } | null, observation }]`, numbered left to right to match the annotated image.
  - `analyses`: each cached analysis with status and whether it is stale.
  - `gramps`: media object, date and description if set.
  - `ledger`: evidence and hypotheses that mention this asset or its faces, summarised.
- **Backed by:** `GET /api/assets/{id}`; `GET /api/faces?id=`; `GET /api/assets/{id}/metadata`; `GET /api/duplicates`; `asset_media_links`; the ledger. Reuses `src/lib/immich/faces.ts` and `read-image-resolution.ts`.

### 6. `get_asset_image`

Returns an image for the agent to look at.

- **Input:** `assetId`, or `documentId` with `page`; `view`: `whole` | `annotated` | `face` | `faces-sheet` | `region`; `faceId` (for `face`); `region: { x, y, width, height }` as fractions (for `region`); `marginPercent` (default 40 for `face`); `maxEdgePx` (default 1024, maximum 2048).
- **Output:** one JPEG image, and a legend: for `annotated` and `faces-sheet`, the face number, `faceId` and current name for each box.
- **Views:**
  - `whole`: the photograph.
  - `annotated`: the photograph with numbered boxes on the faces.
  - `face`: one face with margin, so hair, collar and hat are visible.
  - `faces-sheet`: all faces of the photograph as a numbered contact sheet.
  - `region`: a detail, for a mount stamp, a badge, a number plate.
- **Backed by:** `GET /api/assets/{id}/thumbnail?size=preview|fullsize`, or `/original` for small details; `sharp` for cropping and drawing. For a document page: Gramps `GET /api/media/{handle}/file`, `/thumbnail/{size}` and `/cropped/{x1}/{y1}/{x2}/{y2}`; only `whole` and `region` apply.
- **Notes:** one image per call. The host is short of memory; process one image at a time and cap the size. The image goes to the agent's model provider ([D-DES-005](./DES-005-image-dating-and-analysis-cache.md), privacy).

### 7. `find_related_assets`

Finds photographs that may belong with this one.

- **Input:** `assetId`; `signals`: any of `duplicate`, `reverse`, `print-size`, `scan-order`, `container`, `visual`, `people`, `set`; `limit`.
- **Output:** `groups: [{ signal, assets: [{ assetId, fileName, reason, measure }] }]` and `combined: [{ assetId, signals: [..], score }]`.
  - `print-size`: same size within 2 mm, with the difference.
  - `scan-order`: neighbours within the session, with the distance in position.
  - `visual`: nearest by scene, with rank.
  - `people`: shares named people, with the names.
  - `set`: already in an accepted set.
- **Backed by:** the index; `GET /api/duplicates`; `POST /api/search/smart` with `queryAssetId`; accepted `asset-set` and `asset-pair` hypotheses.
- **Notes:** rules P1 to P6. `score` counts agreeing signals; it is a guide for the agent, not a probability.

---

## Faces and people

### 8. `list_unknown_faces`

The work list.

- **Input:** `kind`: `cluster` | `isolated` | `both`; `assetIds`; `minFaceWidthPx` (default 40); `maxFacesInAsset` (default 12); `withKnownCompanions` (default true); `sort`: `value` | `assets` | `size`; `includeRanks` (default false); `limit`, `cursor`.
- **Output:** `items: [{ kind, faceId | clusterId, faceCount, assets: [assetId], bestFace: { faceId, assetId, widthPx }, companions: [{ personId, name, shared }], topRanked: [{ rank, personId, name }], openHypotheses, value }]`.
- **Value:** higher for more photographs, more known companions, larger faces, and photographs with text. It orders the work ([D-DES-003](./DES-003-deduction-logic.md), order of value).
- **Backed by:** the index; `rank_people_for_face` when `includeRanks`.

### 9. `rank_people_for_face`

Immich's similarity order for a face or cluster.

- **Input:** `faceId` or `clusterId`; `among: [personId]` to rank only given candidates; `limit` (default 10); `excludePeopleInSameAsset` (default true).
- **Output:** `ranked: [{ rank, rankAmongAll, personId, name, namedFaces, treeLink: { grampsId, birthYear, deathYear } | null, inSameAsset }]`, `of` (the number of people ranked), `caveats`.
- **Backed by:** `GET /api/people?closestAssetId=<faceId>` or `?closestPersonId=<clusterId>`. Reuses `getPersonSimilarityRankToFace` in `src/lib/immich/people.ts`.
- **Notes:**
  - Returns order, not distance. Immich exposes no score.
  - Refuses a manual face, which has no embedding. Immich would return a meaningless list without error.
  - Each person is represented by one feature face. `caveats` says so, and notes when a ranked person has many photographs across a long period (rule F5).
  - Unnamed clusters appear in the ranking and are returned, so an isolated face can be matched to a cluster.

### 10. `get_person_dossier`

A person across both systems.

- **Input:** `immichPersonId` or `grampsId`; `include`: any of `family`, `timeline`, `photos`, `companions`, `referenceFaces`, `names`, `correspondence`; `atYear` to compute ages.
- **Output:**
  - `identity`: Immich name and identifier; tree name, Gramps ID, handle; link state, as `find_people` reports it.
  - `vital`: sex; birth and death with date, quality and place; lifespan estimate with its explanation; age at `atYear`.
  - `family`: parents, siblings, spouses with marriage date and place, children; each with birth year and any Immich link.
  - `timeline`: residences and other events with dates and places.
  - `photos`: count; photographs with accepted windows, as the range of dates seen.
  - `companions`: the people most often photographed with them.
  - `referenceFaces`: up to six faces spread across the dated photographs, with `faceId`, `assetId` and window, for comparison at the right age.
  - `names`: the parsed Immich name; tree given names, birth surname, and married surnames taken from spouses; every form the person is known by, each with its source (a general short form, a signature, a caption).
  - `correspondence`: letters written, received and mentioned in, as counts and a date range; addresses by date from letters.
- **Backed by:** `GET /api/people/{id}`, `/statistics`; the index; `GET /api/people/{handle}?profile=all`, `/timeline`; `GET /api/living/{handle}/dates`; `person_links`.

### 11. `get_cooccurrence`

Who appears with whom.

- **Input:** `subject: { personId | clusterId }`, or `network: true` for the whole scope; `minShared` (default 1); `weightByGroupSize` (default true); `limit`.
- **Output:**
  - For a subject: `neighbours: [{ personId, name, shared, weighted, alone, assets: [assetId] }]`. `alone` counts photographs where the two are the only people.
  - For the network: `communities: [{ id, members: [{ personId, name }], strongestPairs, places, windows }]` and `bridges` (people who join communities).
- **Backed by:** the index. Communities by a standard method over the weighted graph.
- **Notes:** rules C1 to C7. A shared photograph of `n` faces counts `1 / (n − 1)` when weighted, so a large group does not dominate.

### 12. `find_similar_faces`

Nearest faces to a face, by embedding distance.

- **Input:** `faceId`; `limit` (default 20, max 100); `maxDistance` (default from [ADR-0010](../../adr/0010-readonly-immich-face-search.md)); `onlyIsolated`; `excludeSameAsset` (default true); `refresh`; `ignoreScope`.
- **Output:** `faces: [{ faceId, assetId, distance, person: { id, name, unnamedCluster } | null }]`, `of`, `indexedAt`, `caveats`.
- **Backed by:** a read-only query on Immich's `face_search` table (`embedding <=> query`); asset and person from the snapshot. [ADR-0010](../../adr/0010-readonly-immich-face-search.md).
- **Notes:**
  - Refuses a manual face, and a face with no `face_search` row.
  - Distance is pgvector cosine, not a probability. Relatives resemble each other.
  - Same-photograph faces are omitted by default (H4 / C6).
  - Isolated faces are included unless `onlyIsolated` is true, in which case named people are dropped.

### 12b. `cluster_unknown_faces`

Suggested groups of isolated faces that are close in embedding space.

- **Input:** `maxDistance` (default from [ADR-0010](../../adr/0010-readonly-immich-face-search.md)); `minFaces` (default 2, not Immich’s 3); `limit`; `refresh`; `ignoreScope`.
- **Output:** `clusters: [{ members: [{ faceId, assetId, person }], count, diameter }]`, `unclustered`, `maxDistanceUsed`, `indexedAt`, `caveats`.
- **Backed by:** embeddings for isolated faces only, from `face_search`; union-find in the MCP process.
- **Notes:** does not write Immich people or clusters. The agent may later `propose_hypothesis` of type `name-cluster`. Default is isolated faces only, so existing Immich people are not re-clustered.

### 13. `find_people` (exists)

A person by name or identifier across Immich and Gramps, with link state. One change is needed: names should be parsed before they are compared ([D-DES-009](./DES-009-names-and-transcription-conventions.md)). Today a search for "Ned" returns every name containing `(nee …)` and no Edward from the tree. For anything beyond a plain lookup, `resolve_name` is the tool.

---

## Tree

### 14. `search_tree_candidates`

Who in the tree could this be? The elimination tool.

- **Input:**
  - `window: { from, to }`: must have been alive within it (H1).
  - `age: { min, max }`: apparent age, tested across the window with tolerance (H2).
  - `sex`: `M` | `F`.
  - `bornBetween: { from, to }`.
  - `givenName`, `surname`, or `name` as typed: matched by the name rules (N1 to N9): short forms, any given name, tolerant spelling, and for women the birth surname or the husband's surname.
  - `places: [text]`: any event at a place whose name contains the text, within the window if given.
  - `relatedTo: { grampsId, maxDegrees }`: within so many steps, by blood or marriage.
  - `linkState`: `any` | `linked` | `unlinked`.
  - `limit`.
- **Output:** `candidates: [{ grampsId, handle, name, nameMatch: { grade, via }, sex, birth, death, ageInWindow: { min, max }, relationToAnchor, immichPersonId, passed: [rule], unknown: [rule] }]`, `considered` (how many were tested), `eliminated: { byLifespan, byAge, bySex, byPlace }` as counts, and the reminder `notInTreeIsPossible: true`.
- **Backed by:** the Gramps snapshot, filtered in memory. The equivalent Gramps rules (`ProbablyAlive`, `HasBirth`, `HasEvent`, `DegreesOfSeparation`) take two to ten seconds each and are used only to verify.
- **Notes:** `unknown` lists rules that could not be tested, for example no birth date. Such a person is kept, not eliminated. In-law steps are computed from families, since the Gramps relationship endpoint reports blood relations only.

### 15. `get_family`

A family as it stood at a date.

- **Input:** `familyId`, or `grampsId` with `as`: `parent` | `child`; `atYear`.
- **Output:** `father`, `mother`, `marriage: { date, place }`, `children: [{ grampsId, name, sex, birthYear, deathYear, ageAtYear, alive, immichPersonId }]` in birth order, `household` (members alive and under about 21 at `atYear`).
- **Backed by:** `GET /api/families/{handle}?profile=all`; the snapshot.

### 16. `get_relationship`

How two tree people are related.

- **Input:** `from`, `to` (Gramps IDs).
- **Output:** `relationship` (text, "father", "first cousin"), `generations: { from, to }`, `commonAncestors`, `path: [{ grampsId, name, step }]`, `byMarriage`.
- **Backed by:** `GET /api/relations/{h1}/{h2}` and `/all`; a shortest path over the snapshot when the endpoint reports none.

### 17. `match_family_composition`

Which family fits this group? Rule G1.

- **Input:** `members: [{ label, sex, age: { min, max } }]`; `window: { from, to }`; `places`; `surnames`; `allowMissing` (default 1); `allowExtra` (default 1); `limit`.
- **Output:** `matches: [{ familyId, parents, year | years, assignment: [{ label, grampsId, name, ageThatYear }], unmatchedMembers, absentFamilyMembers, fit }]`, `familiesTested`.
- **Method:** for each family in scope and each year in the window, compute who was alive and how old; find the best assignment of members to people within the age tolerance and sex; score by members matched, age error, and children in the right order.
- **Backed by:** the snapshot.
- **Notes:** `absentFamilyMembers` matters: a child of the right age who is missing weakens the fit unless accounted for. A match is evidence of kind `family-structure`.

### 18. `find_tree_events`

Events that a photograph might show or that bound it.

- **Input:** `types` (`Marriage`, `Residence`, `Death`, `Military Service`, `Baptism` …); `window`; `places`; `involving: { grampsId, maxDegrees }`; `limit`.
- **Output:** `events: [{ eventId, type, date, quality, place, participants: [{ grampsId, name, role }], family }]`.
- **Backed by:** the snapshot (3,726 events); `GET /api/events/?rules=` to verify.
- **Notes:** rule G3 for weddings; rule D2 for dating. The tree has 172 marriages.

---

## Cache

### 19. `save_asset_analysis`

Stores what was read from a photograph, on the photograph.

- **Input:** `assetId`; `kind`: `transcription` | `dating` | `scene` | `faces` | `physical`; `result` (the shape for the kind, [D-DES-005](./DES-005-image-dating-and-analysis-cache.md)); `method: { model, promptVersion, imageView }`; `sources`.
- **Output:** the stored record, and `replaced` (the earlier record's `analysedAt`, if any).
- **Backed by:** `PUT /api/assets/{id}/metadata` with key `curator.<kind>`.
- **Notes:** idempotent. Refuses to overwrite a pinned record. Sets `status: "proposed"`; only applying an `asset-date` hypothesis sets `accepted`. Reading is through `get_asset_dossier`.

### 20. `get_reference`

Looks up shared research.

- **Input:** `kind`: `studio` | `format` | `fashion` | `uniform` | `postal` | `name-form` | `place`; `key` or `query`; for `name-form`, optionally a person, to get the forms particular to them.
- **Output:** `references: [{ kind, key, value, sources, updatedAt }]`.
- **Backed by:** `deduction_reference`.

### 21. `save_reference`

Stores shared research.

- **Input:** `kind`; `key`; `value`; `sources: [{ title, url, accessed }]`.
- **Output:** the stored record.
- **Notes:** idempotent on `kind` and `key`. A reference without sources is stored as `unsourced` and counts as weak.

---

## Ledger

### 22. `record_evidence`

Records one observation.

- **Input:** `kind`; `subjects: [{ type, id }]`; `statement`; `data`; `source`; `strength`; `independenceKey`; `assumes: [hypothesisId]`.
- **Output:** `evidenceId`; `duplicates` (existing items with the same kind, subjects and independence key).
- **Notes:** immutable once stored. Some tools can record their own answers as evidence when called with `record: true` (`rank_people_for_face`, `get_cooccurrence`, `match_family_composition`, `search_tree_candidates`), so the source is exact.

### 23. `propose_hypothesis`

Records a claim.

- **Input:** `type`; `subjects`; `claim`; `summary`; `evidence: [{ evidenceId, bearing, note }]`; `alternatives: [{ candidate, whyNot }]`; `confidence`; `dependsOn`; `status`: `draft` | `proposed`.
- **Output:** `hypothesisId`; `checks` (the check runs automatically); `status` (a hypothesis with violations stays `draft`).
- **Notes:** types and claim shapes in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md). Proposing a claim identical to an open one returns the existing identifier.

### 24. `check_hypothesis`

Runs the server checks without changing anything.

- **Input:** `hypothesisId`, or a full draft as for `propose_hypothesis`.
- **Output:** `passed`, `violations: [{ check, message, subjects }]`, `warnings`.
- **Notes:** the checks are listed in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md).

### 25. `list_hypotheses`

The review queue and the record.

- **Input:** `status`; `type`; `subject: { type, id }`; `minConfidence`; `detail`; `limit`, `cursor`.
- **Output:** `items: [{ hypothesisId, type, summary, confidence, status, subjects, evidenceCount, checks, proposedAt }]`; with `detail: "full"`, evidence statements, alternatives and dependencies.

### 26. `decide_hypothesis`

Records a person's decision.

- **Input:** `hypothesisId`; `decision`: `accept` | `reject` | `defer`; `decidedBy`; `note`.
- **Output:** new `status`; `superseded` (hypotheses closed by this decision); `invalidated` (hypotheses that depended on a rejected one).
- **Notes:** the checks run again on accept. The tool description tells the agent to call it only when the user has explicitly decided that hypothesis. See open question 3 in [D-DES-001](./DES-001-problem-and-approach.md).

### 27. `ask_question`

Records a question for a person.

- **Input:** `question`; `forWhom`; `subjects`; `wouldSettle: [hypothesisId]`; `assetIds` to show.
- **Output:** `questionId`.
- **Notes:** an answer is recorded with `record_evidence` (`kind: "testimony"`, `data.questionId`), which closes the question.

### 28. `list_questions`

- **Input:** `status`: `open` | `answered`; `forWhom`.
- **Output:** `items: [{ questionId, question, forWhom, assetIds, wouldSettle, status }]`, ordered by how many hypotheses each would settle.

### 37. `start_session`

Opens an agent visit to an investigation ([D-UC-009](../../use-cases/deduction/UC-009-review-investigation-findings.md)).

- **Input:** `scope` (short `ref` or UUID; default the active scope); `agent` (client and model label); `intent` (one sentence).
- **Output:** `sessionId`; `ref`; the brief; counts of existing evidence, hypotheses (by status) and open questions, so a revisit starts informed.
- **Backed by:** `deduction_session` ([D-DES-004](./DES-004-evidence-and-hypothesis-model.md)).
- **Notes:** if the scope named by `ref` is not active, it becomes the active scope for this and later calls. An unclosed earlier session on the same scope is closed as `(not closed)`.

### 38. `end_session`

Closes the visit with a summary.

- **Input:** `sessionId`; `summary` (prompt 15's output, condensed).
- **Output:** the session row; counts of evidence, hypotheses and questions added during the visit.
- **Notes:** idempotent; a second call replaces the summary.

---

## Writes

### 29. `apply_hypothesis`

Carries out an accepted hypothesis. The only tool that changes Immich people, Gramps people, events, places and links. (`save_document_transcript` adds a draft note to Gramps and nothing else.)

- **Input:** `hypothesisId`; `dryRun` (default true); `confirmIrreversible` (default false).
- **Output:** `plan: [{ step, system, action, target, before, after, reversible }]`; when not a dry run, `applicationId` and `status`.
- **Behaviour:** refuses unless the hypothesis is `accepted` and passes the checks at that moment. Steps for each type are in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md). Refuses a plan containing an irreversible step unless `confirmIrreversible` is true.
- **Backed by:**
  - Immich: `PUT /api/faces/{personId}`, `POST /api/people`, `PUT /api/people/{id}`, `POST /api/people/{id}/merge`, `DELETE /api/faces/{id}`, `PUT /api/assets/{id}` (description, date), `PUT /api/assets/{id}/metadata`. Reuses `assignFaceToPerson`, `nameUnassignedFace`, `mergePeopleIntoTarget`.
  - Gramps: `POST /api/objects/`, `PUT /api/people/{handle}`, `PUT /api/media/{handle}`; for letters, events, places, sources and citations through the same endpoints ([D-DES-008](./DES-008-letters-and-postcards.md)). Tree people are created from parsed names, replacing `splitName`. Reuses `setImmichAttribute`, `attachMediaHandle`, `createObject` in `src/lib/gramps/client.ts`.
  - Links: `person_links`, `asset_media_links` through `src/lib/gramps/links.ts`.
- **Notes:** writes to Immich use the target key ([ADR-0002](../../adr/0002-curator-operator-and-target.md)). Applying is idempotent: a second call reports the existing application.

### 30. `undo_application`

Reverses an application where possible.

- **Input:** `applicationId`; `dryRun` (default true).
- **Output:** `plan` of reversing steps; `notReversible` steps; `status`.
- **Backed by:** the before values in `deduction_application`; `POST /api/transactions/history/{id}/undo` for Gramps steps.

---

## Names and documents

### 31. `resolve_name`

Who could this name be? Works for an Immich name, a name in a caption, or a name in a letter.

- **Input:** `name` as written; `context`: any of `window: { from, to }`, `sex`, `writer` (a person, for kinship words and for names in that person's voice), `circleOf: [personId | grampsId]`, `places`; `limit`.
- **Output:**
  - `parsed`: the parsed name ([D-DES-009](./DES-009-names-and-transcription-conventions.md)), with `issues` and the `conventional` form.
  - `kind`: `name` | `kinship` | `title` | `single-word`.
  - `candidates: [{ immichPersonId, grampsId, displayName, grade, via, passed: [rule], inCircle, othersWithSameMatch }]`. `grade` is `exact` | `form` | `spelling` | `partial` | `pattern`. `via` says how: "Ned is a short form of Edward"; "married surname Bamsey, from her husband I0101".
  - `notRecordedIsPossible: true`.
- **Backed by:** the name parser; `name-form` references; the Immich people index; the Gramps snapshot, including spouses for married surnames; the eliminations of `search_tree_candidates` when a window is given.
- **Notes:** rules N1 to N11. For a kinship word with a known writer, the candidates are the writer's relatives of that kind alive in the window (rule M6). A name with unknown parts returns candidates for the known part only, and says so. With `record: true` the result is stored as `name-match` evidence.

### 32. `find_mentions`

Where does this person, name or place occur in the written material?

- **Input:** one of `personId` | `grampsId` (every form the person is known by), `name` as written (expanded by the name rules), `place`, or `text`; `in`: any of `descriptions`, `transcriptions`, `letters`; `window`; `writer`; `limit`, `cursor`.
- **Output:** `mentions: [{ source: { type: "asset" | "document", id }, date | window, asWritten, context, writer, resolvedTo, uncertain, matchedBy }]`, in date order.
- **Backed by:** Immich descriptions (`POST /api/search/metadata`) and cached transcriptions; document readings; Gramps full-text search over transcript notes (`GET /api/search/?query=&type=note`).
- **Notes:** `matchedBy` says which form matched ("Ned", "your brother"). `uncertain` is true when the match lies inside uncertainty marks. Before any letters exist, this already searches the photograph captions.

### 33. `search_documents`

Finds letters and postcards.

- **Input:** `text`; `kind`: `letter` | `postcard` | `envelope`; `writer`, `recipient`, `mentions` (people); `places`; `window`; `undated`; `transcript`: `none` | `draft` | `checked`; `missingReading`; `limit`, `cursor`.
- **Output:** `items: [{ documentId, kind, title, pages, date | window, writer, recipients, transcriptStatus, hasReading, snippet }]`, `total`, `nextCursor`.
- **Backed by:** Gramps `GET /api/media/` and `GET /api/sources/`; Gramps search; the readings table. A document is media whose path is not under `immich/`, grouped by source when there is one, and tagged `Letter`, `Postcard` or `Envelope` when tags are used. Postcards held in Immich as a picture and a paired reverse are included.

### 34. `get_document_dossier`

Everything known about one letter or postcard.

- **Input:** `documentId`; `detail`.
- **Output:**
  - `document`: kind, title, pages with media handles, Gramps date, description, tags, source and citations if any.
  - `transcript`: the text, its status (`draft` | `checked`), who made it and how, and a list of its uncertain readings.
  - `reading`: the structured reading, and whether it is stale ([D-DES-008](./DES-008-letters-and-postcards.md)).
  - `resolved`: for the writer, the recipients and each mention, the accepted or proposed person.
  - `linked`: people, places and events linked to the media in Gramps; photographs the letter refers to.
  - `ledger`: evidence and hypotheses that cite this document.
- **Backed by:** `GET /api/media/{handle}?extend=all`; notes of type `Transcript`; the readings table; the ledger.

### 35. `save_document_transcript`

Stores a draft transcript on the document in Gramps.

- **Input:** `documentId`; `text`, with page labels and uncertainty marks; `method`: `agent` | `ocr`; `hand`, a short description of the handwriting.
- **Output:** the note handle; `status: "draft"`.
- **Backed by:** a Gramps note of type `Transcript` attached to the media object or source (`POST /api/objects/`).
- **Notes:** never replaces a transcript marked `checked`, or one written by a person. A person marks a draft as checked in Gramps Web by editing its first line. This is the one write to Gramps outside `apply_hypothesis`. It adds a clearly marked draft note and changes nothing else.

### 36. `save_document_reading`

Stores the structured reading of a document.

- **Input:** `documentId`; `reading`, in the shape given in [D-DES-008](./DES-008-letters-and-postcards.md); `method: { model, promptVersion }`.
- **Output:** the stored record; `replaced`; `mentionIds`.
- **Backed by:** `deduction_document_reading` in `family_integration`.
- **Notes:** idempotent. Names and places are stored as written. Resolving them is done by hypotheses (`document-parties`, `mention-is-person`). The transcript's hash is recorded, so a corrected transcript marks the reading stale.

---

## Prompts and resources

The MCP server can also publish prompts and resources. Proposed:

- **Prompts:** the prompts in [D-DES-007](./DES-007-agent-prompts.md), registered by name so any client can start one with arguments.
- **Resources:** the active brief; the rule tables of [D-DES-003](./DES-003-deduction-logic.md); the analysis schemas of [D-DES-005](./DES-005-image-dating-and-analysis-cache.md). An agent can then read the rules from the server it is using.

## Sequences

**Unknown beside known people**

```mermaid
sequenceDiagram
  participant A as Agent
  participant S as MCP server
  A->>S: list_unknown_faces
  A->>S: get_asset_dossier
  A->>S: get_asset_image (annotated)
  A->>S: save_asset_analysis (faces, dating)
  A->>S: search_tree_candidates (window, age, sex, relatedTo)
  A->>S: rank_people_for_face (among candidates)
  A->>S: get_cooccurrence (subject)
  A->>S: propose_hypothesis
  S-->>A: checks
  Note over A: present to the user
  A->>S: decide_hypothesis (on instruction)
  A->>S: apply_hypothesis (dry run, then apply)
```

**Dating a photograph**

```mermaid
sequenceDiagram
  participant A as Agent
  participant S as MCP server
  participant W as Web
  A->>S: get_asset_dossier
  A->>S: get_asset_image (whole, then region)
  A->>S: get_reference (studio)
  A->>W: research, if no reference
  A->>S: save_reference
  A->>S: find_related_assets
  A->>S: save_asset_analysis (dating)
  A->>S: propose_hypothesis (asset-date)
```

**Reading a letter**

```mermaid
sequenceDiagram
  participant A as Agent
  participant S as MCP server
  A->>S: search_documents (missingReading)
  A->>S: get_document_dossier
  A->>S: get_asset_image (documentId, page)
  A->>S: save_document_transcript (draft, if none)
  A->>S: save_document_reading
  A->>S: resolve_name (writer, recipients, mentions)
  A->>S: find_mentions (the same forms in captions)
  A->>S: search_assets (window, places) for a photograph referred to
  A->>S: record_evidence (letter)
  A->>S: propose_hypothesis (document-parties, mention-is-person, tree-event)
```

## Open questions

- Whether `decide_hypothesis` is exposed over MCP at all, or acceptance happens only in curator (open question 3 in [D-DES-001](./DES-001-problem-and-approach.md)).
- Whether the Gramps snapshot should be refreshed on a timer or only on request. Proposed: on request, and automatically after `apply_hypothesis` writes to Gramps.
- Whether tool answers should include thumbnails as links for clients that can show them. Not proposed; `get_asset_image` is enough.
- A cap on images per session, to limit cost and what is sent to the model provider.
