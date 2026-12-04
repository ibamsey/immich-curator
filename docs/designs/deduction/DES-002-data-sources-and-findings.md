# D-DES-002: Data sources and findings

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).

## Goals / non-goals

**Goals**

- Record what the Immich and Gramps APIs can supply for identification, and what they cannot.
- Record what the live library and tree actually contain, so the logic and tools are designed for the real data.

**Non-goals**

- A full API reference. Only endpoints relevant to identification are listed.

All figures were read on 2026-11-21 with read-only requests. Nothing was written to either system.

## Immich

Version 3.3.5. Server features enabled: smart search, facial recognition, duplicate detection, text recognition, map, reverse geocoding. Face import is disabled. The system configuration endpoint is not available to the curator key (403), so the facial recognition thresholds could not be read; `minFaces` is 3 according to the server's public configuration.

### Endpoints that matter

| Need | Endpoint | Notes |
|------|----------|-------|
| List people | `GET /api/people` | Paged. Filters: `name`, `withHidden`, `isHidden`, `isFavorite`. Returns named people and unnamed clusters that have at least `minFaces` faces. |
| Rank people by similarity to a face | `GET /api/people?closestAssetId=<face id>` | Despite the name, the value is a face identifier. Returns people in order of similarity. No distance or score. |
| Rank people by similarity to a person | `GET /api/people?closestPersonId=<person id>` | Same ordering, from one person's feature face. |
| One person | `GET /api/people/{id}`, `GET /api/people/{id}/statistics` | Name, birth date, hidden, favourite; asset count. |
| Search people by name | `GET /api/search/person?name=` | |
| Create, rename, set birth date | `POST /api/people`, `PUT /api/people/{id}` | |
| Merge people | `POST /api/people/{id}/merge` | Cannot be undone through the API. |
| Faces in an asset | `GET /api/faces?id=<asset id>` | Bounding box in pixels, image dimensions, person or none, source (`machine-learning`, `manual`, `exif`). |
| Assign a face to a person | `PUT /api/faces/{personId}` with `{ id: faceId }` | |
| Create a face by hand | `POST /api/faces` | A manual face has no embedding. |
| Delete a face | `DELETE /api/faces/{id}` | |
| Search assets by metadata | `POST /api/search/metadata` | Description text, file name and path, people, tags, albums, date range; `withExif`, `withPeople`. |
| Search assets by meaning | `POST /api/search/smart` | Text query, or `queryAssetId` for visually similar photographs. |
| Count matching assets | `POST /api/search/statistics` | |
| One asset | `GET /api/assets/{id}` | Description, dimensions, people, tags, stack, duplicate group. |
| Keyed data on an asset | `GET` and `PUT /api/assets/{id}/metadata`, `DELETE /api/assets/{id}/metadata/{key}`, bulk `PUT /api/assets/metadata` | Any key with a JSON object value. Empty for every asset today. |
| Recognised text | `GET /api/assets/{id}/ocr` | Text, score and box per line. |
| Images | `GET /api/assets/{id}/thumbnail?size=thumbnail|preview|fullsize`, `GET /api/assets/{id}/original`, `GET /api/people/{id}/thumbnail` | |
| Duplicates, tags, albums | `GET /api/duplicates`, `GET /api/tags`, `GET /api/albums` | |

Curator already wraps most of these in `src/lib/immich/` (`people.ts`, `faces.ts`, `assets.ts`, `duplicates.ts`, `tags.ts`).

### How similarity ranking really works

From the Immich 3.3.5 server source (`person.repository.ts`, `person.service.ts`):

- The ordering compares the query face's embedding with the embedding of each person's **feature face**: one face per person. A person with forty photographs across fifty years is represented by one of them.
- Favourite people are ordered before everyone else, ahead of similarity. There are no favourites today; the tools must not rely on that.
- If the identifier is not a face with an embedding, the similarity term is empty and the list silently falls back to the default order (named people first, then by face count). An asset identifier, or a manually drawn face, gives a plausible-looking list that means nothing. Verified: passing an asset identifier returned the three people with the most faces.
- Clustering assigns an isolated face only when it finds `minFaces` matches within the distance threshold. Immich never compares two isolated faces for the user.
- Faces created by hand are skipped by recognition. They can be named but never ranked.

### Measured accuracy of the ranking

For each of the 398 machine-detected faces already on a named person, the true person's position in the ranked list:

| Group | Faces | First | Top 3 | Top 5 | Top 10 |
|-------|-------|-------|-------|-------|--------|
| All | 398 | 86% | 91% | 93% | 96% |
| People with 2 to 4 faces | 94 | 91% | 94% | 94% | 95% |
| People with 5 to 14 faces | 102 | 92% | 98% | 99% | 99% |
| People with 15 or more faces | 151 | 73% | 83% | 87% | 93% |
| Face narrower than 60 pixels | 71 | 85% | 93% | 94% | 96% |
| Face 120 pixels or wider | 114 | 87% | 92% | 93% | 95% |

These figures flatter the ranking. Many of these faces were named because Immich had already grouped them, and each person's feature face matches itself. For the 775 isolated faces, which Immich already failed to place, expect lower figures. The fall to 73% for people with many photographs shows the cost of one feature face across a lifetime. Face size made little difference.

Working conclusion: first place is useful evidence but not proof; a place in the top ten means "worth considering"; absence from the top ten is weak evidence against.

### What the library contains

| Item | Finding |
|------|---------|
| Assets | 348 JPEG images, no videos. All scans from one flatbed scanner (Canon CanoScan LiDE 400). |
| Capture dates | All are scan dates (2023: 93, 2024: 8, 2026: 247). No photograph carries its real date. |
| Location | None. No coordinates, city, state or country on any asset. |
| Albums | `Poundsgate` holds all 348 and is shared. |
| People | 114: 101 named, 13 unnamed clusters, none hidden, 4 with a birth date. |
| Faces | 1,242: 1,221 machine-detected, 21 manual. 419 on named people, 48 on clusters, 775 isolated. |
| Faces per person | 52 people have one face; 9 have two; four people have 24, 37, 47 and 54. |
| Face size | Median 80 pixels wide; smallest 22; largest 918. |
| Descriptions | 112 assets (32%). |
| Recognised text | None returned for 60 assets sampled; searching recognised text for a known studio town found nothing. |
| Duplicates | 3 groups of two. No stacks. |
| Smart search | Works for text queries and for "similar to this photograph". |

**Faces per photograph**

| Faces | 0 | 1 | 2 | 3 to 6 | 7 to 12 | 13 to 25 | 26 or more |
|-------|---|---|---|--------|---------|----------|-----------|
| Photographs | 60 | 105 | 54 | 80 | 32 | 13 | 4 |

**Names are free text, in a loose convention.** `???` stands for an unknown given name or surname; `(nee Smith)` gives a maiden name; `(aka Jim)` a nickname; other brackets and question marks show doubt about a reading. Of the 101 names:

| Form | Count | Examples |
|------|-------|----------|
| Plain given name and surname | 76 | `Fred Bamsey` |
| `???` for an unknown part | 9 | `Edie ???`, `Frank ???` |
| `(nee …)` | 7 | `Rose Partridge (nee Warren)` |
| `(aka …)` | 1 | `Bill French (aka lodger)` |
| A bracket with neither | 2 | `William Bamsey (Bill)`, `Margret Michelmore (Steemson)` |
| A lone `?` | 2 | `Gordon Bamsey ?`, `?oralie ???` |
| A title | 4 | `Mrs. Fraser`, `Col S.R.A. Hankey` |
| A single word | 5 | `Powell`, `Sarah` |
| Typing slips in the marks | 3 | `Edna Harvey (nee Brain))` |

A name can fall in more than one row. The names also include duplicates under different spellings (two spellings of one Josephine; three entries that appear to be one Margaret under maiden and married names), short forms, and misspellings.

**Linked pairs show how far names diverge.** Each of these Immich names is linked to the tree person beside it (confirmed with `find_people`):

| Immich name | Tree name | Difference |
|-------------|-----------|------------|
| `Ned Bamsey` | Edward Bamsey | Short form |
| `Geoffery Bamsey` | Bernard Geoffrey Bamsey | Second given name; spelling |
| `Matilda Brain` | Caroline Matilda Halliday | Second given name; married surname against birth surname |
| `Lillian Bamsey` | Lilian Helena Brian | Spelling; married surname against birth surname |
| `Edna Harvey (nee Brain))` | Edna Philis Brain | Married surname; maiden name in the convention |

None would be found by comparing the two names as text. A search of `find_people` for "Ned" returns the linked Ned, no other Edward, and all seven `(nee …)` names. Reading, matching, and the compliance class of each form above are specified in [D-DES-009](./DES-009-names-and-transcription-conventions.md). The counts here are the 2026-11-21 survey, not the catalogue rules.

**Descriptions fall into recognisable kinds** (a description can be several):

| Kind | Count | Example |
|------|-------|---------|
| States a year | 36 | `Jan 1937` |
| Quotes an inscription | 27 | `"For Ida, With best wishes for Xmas 1916"` |
| Names a studio or photographer | 14 | `Studio: Scott Galloway, Torquay` |
| Uses a kinship word | 9 | `"Mum, Frank & Jessie"` |
| States an age | 4 | `"Edie aged 2 1/2 years and her playmate Thelma Bevan Aged 4 yrs, Xmas 1916"` |
| Points to a reverse | 2 | `See image ... for reverse` |

Years mentioned run from 1910 to 1984, most between 1914 and 1960. Studios named are in Torquay, Paignton, Newton Abbot, Rocester, Uttoxeter, Ashbourne, West Bromwich, Keynsham, and Albany in Western Australia: at least a Devon group, a Staffordshire group and an emigrant branch.

**Provenance signals**

| Signal | Coverage | Source |
|--------|----------|--------|
| Storage container | 146 assets in three pouches: blue bag pouch 5 (55), orange bag pouch 4 (35), orange bag pouch 6 (56) | Tags `archive/bag/<colour>/pouchN` |
| Scan order | 250 assets carry a scan timestamp in the file name, in 23 sittings; the median gap between scans is 41 seconds | File names `photo_YYYY-MM-DD_HH-MM-SS.jpg` |
| Print size | Computable for all assets from pixels and scan resolution ([ADR-0004](../../adr/0004-computed-asset-metadata-fields.md)) | Assuming 600 dpi, clusters appear near 55 × 80 mm, 60 × 85 mm and 85 × 135 mm |
| Topic tags | `weddings` (18), `wedding batch 3` (4), `Australia` (3), a few others | Tags |
| Upload and scan batch tags | One per file, so no use for grouping | Tags `import/scanner/...`, `{immich-go}/...` |

A first test of the grouping signals, on pairs where both photographs have named people: photographs scanned next to each other share a named person 30% of the time, against 20% for random pairs; random pairs with the same print size share one 41% of the time. Each sample is 54 pairs, so treat these as indications that the signals carry information, not as weights.

### Gaps on the Immich side

- The HTTP API still gives no distance between faces. Distances come from read-only `face_search` ([ADR-0010](../../adr/0010-readonly-immich-face-search.md), [D-DES-001](./DES-001-problem-and-approach.md) question 1 decided).
- No way to list all faces; they are fetched asset by asset. Fetching all 348 took under two seconds with six parallel requests, so the server can hold an index in memory.
- Asset metadata keys cannot be searched. Finding "all photographs dated in the 1920s" means reading the key from each asset or keeping an index.
- Text recognition yields nothing at present.

## Gramps

Gramps 6.0.8 with Gramps Web API 3.25.1, reached by curator at `GRAMPS_API_BASE_URL` with the family host header ([ADR-0007](../../adr/0007-gramps-immich-integration.md)).

### Endpoints that matter

| Need | Endpoint | Notes |
|------|----------|-------|
| List or filter people | `GET /api/people/` | `profile=self` adds display name, birth and death summaries. `rules=` takes a filter (below). `keys=` limits fields. Total in `X-Total-Count`. |
| One person in full | `GET /api/people/{handle}?profile=all&extend=all` | Families with parents, spouse and children; events; references. |
| A person's life in order | `GET /api/people/{handle}/timeline` | Own events and relatives' events, each with the person's age. |
| Lifespan estimate | `GET /api/living/{handle}`, `GET /api/living/{handle}/dates` | Whether living, estimated birth and death, and an explanation. |
| Relationship of two people | `GET /api/relations/{h1}/{h2}`, `.../all` | Text such as "grandfather", generations to the common ancestor, common ancestors. |
| Families, events, places | `GET /api/families/`, `/api/events/`, `/api/places/` | All accept `rules=` and `profile=`. |
| Full-text search | `GET /api/search/?query=&type=` | Supports `AND` and wildcards; returns a score. |
| Create objects | `POST /api/people/`, `POST /api/objects/` | `objects` creates several in one transaction. |
| Edit | `PUT /api/people/{handle}`, and the same for other types | |
| Merge two people | `POST /api/people/{keep}/merge/{remove}` | |
| Change history and undo | `GET /api/transactions/history/`, `POST /api/transactions/history/{id}/undo` | Lets a Gramps write be reversed. |
| Media | `GET /api/media/`, `GET /api/media/{handle}`, `/file`, `/thumbnail/{size}`, `/cropped/{x1}/{y1}/{x2}/{y2}`, `/face_detection`, `/ocr` | Media objects carry a date, description, attributes, notes and tags. Upload is `POST /api/media/` with the file. |
| Text recognition on media | `POST /api/media/{handle}/ocr?lang=eng&format=string` | Tesseract; suits print and typescript, not handwriting. Runs as a task. |
| Notes | `GET /api/notes/`, created through `POST /api/objects/` | Note types include `Transcript`, `Source text`, `Research`, `Analysis` and `Media Note`. Notes are indexed by search (verified with `type=note`). |
| Sources and citations | `GET /api/sources/`, `GET /api/citations/` | A source has a gallery of media and a media type (`Manuscript`, `Card`, `Photo` and others). A citation carries a five-level confidence. |

Curator already wraps people, search and media creation in `src/lib/gramps/` (`client.ts`, `service.ts`, `links.ts`).

### Filter rules

`GET /api/people/?rules=<json>` accepts the Gramps filter rules: 95 for people. The ones that serve identification, all verified against the live tree:

| Rule | Use | Result and time on this tree |
|------|-----|------------------------------|
| `ProbablyAlive` (date) | Who could have been alive on a date | 374 for June 1925; 2.6 s |
| `HasBirth` (date expression) | Born in a window, for example `between 1890 and 1940` | 156; 2.5 s |
| `DegreesOfSeparation` (person, degrees) | The circle around a known person | 75 within two degrees of one person; 0.6 s |
| `IsRelatedWith` (person) | Blood relatives | Combined with `ProbablyAlive`: 334; 9.7 s |
| `HasEvent` (type, date, place text, ...) | People with an event in a place | 338 for "Devon", 74 for "Staffordshire"; about 3 s |
| Combination with `function: and` | Alive in 1925 with an event in Devon | 79; 5.2 s |
| `HasNameOf`, `SearchName`, `RegExpName`, `HasNickname`, `HasAlternateName` | Name matching | |
| `IsDescendantOf`, `IsAncestorOf`, `IsSiblingOfFilterMatch`, `IsSpouseOfFilterMatch`, `HasCommonAncestorWith` | Structural queries | |

The last argument of `HasEvent` must be `"0"` or `"1"`; an empty string gives a 422 error.

Rule queries take seconds. Fetching all 2,008 people with `profile=self` took about eight seconds. The tools should take a snapshot of the tree, filter it in memory, and refresh it on request.

### What the tree contains

| Item | Finding |
|------|---------|
| People | 2,008 (1,041 male, 962 female, 5 unknown); 165 marked private |
| Families | 882 |
| Events | 3,726: birth 1,816, death 1,295, residence 347, marriage 172, burial 56, baptism 25, military service 9, probate 4 |
| Places | 1,436, all of type "Unknown", no hierarchy, 2 with coordinates. A place is a text string such as `Widecombe In The Moor, Devon`. |
| Media | 12, all Immich photographs by reference; dates and descriptions empty. No letters or postcards yet. |
| Names | Given names and a surname list, with fields for call name, nickname, and alternate names typed as birth name, married name or "also known as". No one has a call name or nickname recorded; 3 people have an alternate name; 351 have more than one given name. Women are recorded under their birth surname, as is usual in a tree; the linked examples confirm it. |
| Notes | 177, all person notes |
| Sources, citations, tags | None |
| Birth dates | 1,787 people have one; 1,243 have a death date; 1,585 have a birth place |
| Era | Born 1500 to 1879: 1,650. Born 1880 or later: 137 (1880 to 1899: 57; 1900 to 1919: 50; 1920 on: 30). |
| Surnames | 779 distinct. Largest: Bamsey 130, Fretwell 42, Draper 28, Parker 25, Fowler 24, Edge 23, Brain 22. |
| Estimated dates | 695 events carry an "estimated" date; the date model also holds before, after, about and ranges. |
| Attributes | `ancestry pid` on 1,922 people; `2018 chart id` on 119; `Immich person ID` on 12 |
| Shape | 770 people have no parents recorded; 416 have no family of their own |

### What this means

- **The tree is a pedigree.** It is deep and narrow. For the photographic era it holds a small number of people, mostly Bamsey, Fretwell, Parker and Edge lines. In-laws' families, neighbours and friends are largely absent.
- **Candidate lists from the tree are short.** 79 people were plausibly alive in 1925 with a Devon event. Adding sex and an age band usually leaves fewer than ten.
- **"Not in the tree" is common.** Twelve of 101 named Immich people are linked. Surnames with many photographs (French, Scragg, Partridge, Hannaford, Nosworthy, Axford, Millward) have no one in the tree.
- **Places match as text.** There is no hierarchy to say that Torquay is in Devon. A region in the brief has to be expanded to county and town names ([scope-brief-template.md](./scope-brief-template.md)).
- **Relationship answers cover blood relatives.** A query between two people related only by marriage returned no relationship. In-law paths have to be computed from the family records.
- **Gramps can hold what is deduced.** Media dates can be estimated ranges. A person's media reference can carry the rectangle of their face (`rect`, currently empty). Notes and attributes can carry reasoning. Citations have a five-level confidence that matches the scale in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md).
- **Gramps writes can be undone.** The transaction history has an undo endpoint.
- **Gramps is ready for letters.** A scan uploads as media; a transcript fits a note of type `Transcript`, which search then finds; a multi-page letter fits a source with the pages in its gallery; a fact drawn from it fits a citation. Gramps has no keyed data on a media object, so the structured reading of a letter needs a home in curator's database. See [D-DES-008](./DES-008-letters-and-postcards.md).
- **The tree's names need the same care as Immich's.** With no call names recorded, any given name may be the one a person used. One tree person created by curator has a broken name (I0504: given name `Shelia Bamsey (nee`, surname `Reed)`), because the Immich name was split at its last space.

## Curator's own data

| Store | Content | Use here |
|-------|---------|----------|
| `family_integration.person_links` | Immich person to Gramps person, one to one | The link a hypothesis creates |
| `family_integration.asset_media_links` | Immich asset to Gramps media object | Where an accepted date can be written in Gramps |
| Computed print size | Millimetres from pixels and scan resolution | Grouping prints from one film |
| `find_people` (MCP) | A person by name or identifier across both systems | Already live |

`family_integration` is a Postgres database on the curator host (`family_postgres`, port 5433, loopback only). It is the natural home for the evidence ledger.

## Sources outside both systems

| Source | Supplies | How |
|--------|----------|-----|
| You, in the brief | Families, places, dates, who kept each pouch, who wrote the captions | [scope-brief-template.md](./scope-brief-template.md) |
| Relatives | Names, relationships, occasions | Questions prepared by the agent; answers recorded as evidence |
| Letters and postcards, to be scanned into Gramps | Writers, recipients, dates, addresses, people and events mentioned, the names a family used, references to photographs, handwriting | Transcribed in Gramps; read by the agent ([D-DES-008](./DES-008-letters-and-postcards.md)) |
| The image itself | Apparent ages, clothing, hair, setting, vehicles, uniforms, the mount and print style, handwriting | The agent's model reads images returned by a tool |
| Published references | When a studio traded, when a fashion or a print format was current, where a landmark is | The agent's web research; results cached ([D-DES-005](./DES-005-image-dating-and-analysis-cache.md)) |

## Inventory of signals

| Signal | Source | Coverage today | Reliability |
|--------|--------|----------------|-------------|
| Name written on or about the photograph | Description | 112 assets have text | High when contemporary and specific |
| Stated date | Description | 36 assets | High |
| Stated age with date | Description | 4 assets | High; gives a birth year |
| Sender and recipient | Description | Part of the 27 inscriptions | High for the relationship, moderate for who is pictured |
| Studio and town | Description | 14 assets | Moderate for place; date after research |
| Face similarity rank | Immich | Every machine-detected face | Moderate; see measurements |
| Immich cluster membership | Immich | 48 faces in 13 clusters | Moderate to high |
| Appearing together | Faces index | 172 assets with a named person | Moderate for circle, weak for identity |
| Alive, age, sex | Gramps | People in the tree | Decisive for elimination |
| Family structure | Gramps | 882 families | Strong for family groups |
| Residence and event places | Gramps | 347 residences, plus birth and death places | Moderate |
| Storage container | Tags | 146 assets | Weak to moderate |
| Print size | Computed | All | Weak alone, useful in combination |
| Scan order | File name | 250 assets | Weak |
| Visual similarity of scenes | Immich smart search | All | Weak to moderate |
| Attire, hair, format | Image, via the agent | All, on demand | A window of a decade or so |
| An Immich name, parsed | Immich people | 101 names, 25 of them not plain | A clue to who is meant; strength depends on how it matches |
| Writer, recipient, date and address of a letter | Gramps media and transcript | None yet | High |
| People and events mentioned in a letter | Transcript | None yet | Moderate to high; depends on resolving the name |
| A postcard message already in a description | Immich description | A handful | High for sender and recipient |
| Handwriting matched between a letter and a caption | Images, via the agent | None yet | Moderate |

## Open questions

- Can the curator key write asset metadata (`PUT /api/assets/{id}/metadata`)? Not tested, because the survey was read-only.
- Why does text recognition return nothing? Check whether the job has run.
- What are the facial recognition thresholds? An administrator can read them in the Immich settings.
