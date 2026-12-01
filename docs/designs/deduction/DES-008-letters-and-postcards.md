# D-DES-008: Letters and postcards

**Traces to:** no story yet for deduction; see [D-DES-001](./DES-001-problem-and-approach.md). The letter as Gramps media comes from [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md) and [G-UC-003](../../use-cases/gramps-integration/UC-003-add-letter-date-and-place-in-gramps.md).

## Goals / non-goals

**Goals**

- Use a collection of letters and postcards, scanned into Gramps media and transcribed, as a source of names, places, dates and relationships.
- Connect what the letters say to the photographs, the people and the tree, so that it creates links and supports hypotheses.
- Keep the transcript with the letter in Gramps, where it can be read and searched.

**Non-goals**

- Importing letters into Immich. They stay Gramps-native media ([G-DES-002](../gramps-integration/DES-002-media-reference-and-metadata.md)).
- A scanning or transcription workflow in curator. Scans are uploaded and described in Gramps Web.
- Treating a transcript as fact. A letter is a witness; what it says is evidence.

**State today.** No letters have been scanned. Gramps holds 12 media objects, all references to Immich photographs. This document is therefore a design for material not yet seen, and its assumptions should be tested against the first batch.

## Design

### Why letters matter here

Photograph captions rarely say who wrote them. A letter does: it has a writer, a recipient, a date and usually an address. That makes it the strongest source for exactly the things the photographs lack.

| A letter supplies | Use |
|-------------------|-----|
| Writer and recipient | Two people who knew each other and were alive on that date; the relationship in the salutation and signature |
| An address and a date | Where the writer lived then: a residence the tree may lack |
| The recipient's address, on an envelope or postcard | Where the recipient lived then |
| A postmark | Date and place of posting; on a holiday postcard, where the writer was |
| People mentioned | The shared circle of writer and recipient, by the names the family used |
| Events mentioned | Births, marriages, deaths, illness, moves, visits, enlistment, each with an approximate date |
| Who was where | That someone was, or was not, at a place at a time |
| Reference to a photograph | "I enclose a snap of the children": a direct link to a print |
| Handwriting | The same hand on the back of a photograph identifies who annotated it |
| The names in use | Ned, Lil, Fidge: how people were actually addressed |
| Who kept it | Letters are kept by the recipient, which says whose bundle this was |

The library already holds postcard messages as photograph descriptions: `"To Dearest Lil, From Margery."`, `"To Lil, Fred and Geoffery, with love, Chris"`, `"To Grandma, Wishing you a happy Christmas ..."`. A picture postcard is both a photograph and a letter. The rules below apply to those as well as to the new collection.

### What a document is

| Term | Meaning |
|------|---------|
| Document | One letter or postcard: one or more scans, with a transcript |
| Page | One scan: a side of a sheet, the picture side or message side of a card, an envelope |
| Reading | The structured content drawn from the transcript: parties, date, places, mentions, events |
| Mention | One occurrence of a person's name, or a reference to a person ("Mother", "the baby"), in a document |

**In Gramps.** Each page is a media object, uploaded as now. A document with one scan is that media object. A document with several scans is grouped by a Gramps source: the source represents the letter, its gallery holds the pages, and its type is `Manuscript` for a letter or `Card` for a postcard. A fact drawn from the letter can then cite it.

**Telling documents from photographs.** Immich photographs in Gramps have a path beginning `immich/`. Anything else is Gramps-native. To be explicit, tag pages `Letter`, `Postcard` or `Envelope` in Gramps when uploading. Gramps has no tags at present, so these would be the first.

**Picture postcards already in Immich** stay there. The picture side is an asset; the message side is its paired reverse ([D-DES-003](./DES-003-deduction-logic.md), rule P6). The tools present such a pair as a document as well, so one prompt reads both kinds.

### The transcript

**Where.** A Gramps note of type `Transcript`, attached to the media object, or to the source when there is one. Gramps indexes notes for search (verified: a search restricted to notes finds text inside them), so every transcript becomes searchable in Gramps Web and through the API as soon as it is saved.

**Who.** Three routes produce the same note:

| Route | Suits | How |
|-------|-------|-----|
| You, typing in Gramps Web | Anything; the most reliable | A note on the media object |
| Gramps text recognition | Typed or printed text | `POST /api/media/{handle}/ocr?lang=eng`. Handwriting is beyond it. |
| The agent | Handwriting | Reads the page image, writes a draft transcript through a tool |

**Form.** Plain text, line for line where practical, pages separated and labelled. Uncertain readings use the marks in [D-DES-009](./DES-009-names-and-transcription-conventions.md): `[word?]`, `[?]`, `[...]`. The first line states the status:

```text
Transcript: draft (agent, 2026-11-21) | Pages: 2 | Hand: blue ink, sloping

[Page 1]
14 Station Road
Paignton
Tues. 3rd March

Dear Lil,
Just a line to say we got home safe ...
```

The text above shows the form only; it is invented.

**Status.** `draft` until a person has read it against the scan, then `checked`. Evidence drawn from a draft transcript of handwriting is capped at moderate. Uncertain words never carry more than a lead.

**Nothing is normalised in the transcript.** Spelling, abbreviations and names stay as written. Interpretation belongs to the reading.

### The reading

The reading is the structured form of what the letter says. It is produced by the agent from the transcript and the page images.

```json
{
  "schema": "curator.document-reading/1",
  "documentId": "…",
  "transcriptHash": "…",
  "kind": "letter",
  "parties": {
    "writer": { "asWritten": "Ned", "signature": "Your loving brother, Ned" },
    "recipients": [{ "asWritten": "Lil", "salutation": "Dear Lil" }]
  },
  "date": {
    "asWritten": "Tues. 3rd March",
    "window": { "from": "1931-03-03", "to": "1936-03-03" },
    "basis": ["weekday and day of month", "stamp"],
    "candidates": ["1931-03-03", "1936-03-03"]
  },
  "places": [
    { "asWritten": "14 Station Road, Paignton", "role": "writer-address" },
    { "asWritten": "Torquay", "role": "mentioned", "context": "went over to Torquay Sunday" }
  ],
  "postmark": { "place": null, "date": null },
  "mentions": [
    { "id": "m1", "asWritten": "Mother", "kind": "kinship", "relativeTo": "writer", "context": "Mother is much better" },
    { "id": "m2", "asWritten": "Aunt Nell", "kind": "name", "context": "Aunt Nell came Sunday with the children" }
  ],
  "events": [
    { "kind": "visit", "who": ["m2"], "where": "writer-address", "when": "the Sunday before", "context": "…" },
    { "kind": "illness", "who": ["m1"], "context": "…" }
  ],
  "photographs": [
    { "context": "I enclose the snap we had taken on the sands", "who": [], "where": "the sands" }
  ],
  "hand": { "description": "blue ink, sloping, long descenders", "sameAs": [] },
  "physical": { "pages": 2, "envelope": false, "stamp": null, "stationery": null }
}
```

The values show the shape; they are invented.

- **As written.** Every name and place keeps the letter's wording. Resolving "Ned" or "Aunt Nell" to a person is a separate step and a hypothesis.
- **Mentions carry context.** A short quotation, so the evidence can be checked without opening the letter.
- **Stale readings.** The reading records a hash of the transcript. When the transcript is corrected, the reading is offered for redoing.

**Where.** A table in `family_integration` keyed by the document ([D-DES-004](./DES-004-evidence-and-hypothesis-model.md)). Gramps has no keyed data on a media object, and structured data in a note would clutter the tree. What is accepted is then written to Gramps in its own terms: a date on the media, people and a place linked, events, citations.

### Rules for correspondence

These extend [D-DES-003](./DES-003-deduction-logic.md). Name rules (N) are in [D-DES-009](./DES-009-names-and-transcription-conventions.md).

| Rule | Statement | Strength |
|------|-----------|----------|
| M1 Parties | Writer and recipient knew each other and were both alive on the date. The salutation and signature state the relationship in the writer's own words. | Strong |
| M2 Writer's address | The address at the head of a letter is where the writer lived, or was staying, on that date. | Strong for presence; moderate for residence |
| M3 Recipient's address | An envelope or the address side of a postcard gives where the recipient lived on that date. | Strong |
| M4 Postmark | Gives a date and the place of posting. On a holiday card the writer was away from home, and the picture shows where. | Strong for date; moderate for place |
| M5 Mentions | A person mentioned without explanation is known to both writer and recipient. Resolve the name through the writer's relatives first, then the recipient's, then their neighbours. | Moderate for the circle; identity depends on the name rules |
| M6 Kinship in the writer's voice | "Mother", "our Tom", "your Fred": the writer is known, so kinship words resolve directly through the tree (rule T3 with its unknown removed). | Strong when the writer is identified |
| M7 Events | An event mentioned happened shortly before the date. A birth, marriage or death can be matched to the tree or proposed for it. | Strong for the fact; the date is a window |
| M8 Names in use | A signature is the best evidence of what a person was called. A salutation is the best evidence of what they were called by that writer. | Strong; feeds rule N10 |
| M9 Presence and absence | A letter places its writer at an address on a date, and often places others ("Tom is home on leave", "Father is still in hospital"). This supports or excludes their presence in a photograph of that time (rule H9). | Moderate; strong when specific |
| M10 Photograph referred to | A letter that encloses or describes a photograph can be matched to a print by date, place, people and subject. | Strong when one print fits; a lead otherwise |
| M11 Same hand | Handwriting on a photograph that matches a letter's identifies who wrote the caption, which settles the kinship words in that person's captions (T3, T7). | Moderate; a comparison by eye, not forensic |
| M12 Series | Letters from one writer in date order give a timeline of where they were and who was with them. | Moderate |
| M13 Custody | Letters are kept by the recipient. A bundle addressed to one person was theirs, and so, probably, were the photographs stored with it (rule P3). | Moderate |
| M14 Silence | Not being mentioned is weak evidence at best. | Weak |

**Dating a letter.** In order: a full date as written; a postmark; a partial date completed by the calendar ("Tues. 3rd March" fits only certain years); the stamp and postal rate; the address, against known residences; events referred to; the stationery. A partial date gives candidate years, which other evidence then chooses between. Stamps and postal rates are researched once and kept as references, like studios ([D-DES-005](./DES-005-image-dating-and-analysis-cache.md), rule D10).

**Caution on second-hand report.** A writer reports what they know. "Aunt Nell's girl is to be married" is first-hand about the family's understanding and second-hand about the wedding. Evidence records which.

### How letters connect to photographs

| Connection | Through | Result |
|------------|---------|--------|
| A print referred to in a letter | M10 | The print gains a date, a place, and sometimes names |
| A visit or occasion in a letter | M7, M9 | A candidate occasion for photographs of that window and place: who was together, where |
| A residence | M2, M3 | A place for a household at a date; supports placing photographs (L1) and candidates for studio portraits (T6) |
| A name in use | M8, N10 | Resolves captions and inscriptions that use the same form |
| The hand | M11 | Identifies the annotator of a pouch |
| A person the tree lacks | M5, M7 | A candidate for an unlinked Immich person or an unnamed cluster of the same circle |
| Someone's whereabouts | M9, H9 | Rules a person in or out of a photograph |

The reverse also holds. A dated, captioned photograph can settle a letter's year, or say who "the children" were.

### Additions to the model

Detailed in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md).

- **Subjects:** `document` (a Gramps media or source handle, or an Immich front and reverse pair) and `mention` (a document and a mention identifier).
- **Evidence kinds:** `letter` (what a letter states, with first-hand or reported), `name-match`, `handwriting`.
- **Hypothesis types:** `document-date`, `document-parties`, `mention-is-person`, `tree-event`, `document-refers-to-asset`, `same-hand`, `name-correction`.

### What an accepted hypothesis writes

| Hypothesis | Written to Gramps | Written to Immich |
|------------|-------------------|-------------------|
| `document-date` | Media date, as exact, estimated or a range | Nothing |
| `document-parties` | Writer and recipients linked to the media; the letter's source titled "Letter, writer to recipient, date" | Nothing |
| `mention-is-person` | The person linked to the media | Nothing |
| `tree-event` | A new event (often Residence), with place, date, participants, and a citation of the letter | Nothing |
| `document-refers-to-asset` | If the photograph has a Gramps media object, a note linking the two | A line appended to the description; the date window, if the letter gives one |
| `same-hand` | A note on the media | Nothing; recorded in the ledger and used for captions |
| `name-correction` | Nickname or call name on the person, if linked | The Immich person's name, in the convention |

Places follow [G-UC-003](../../use-cases/gramps-integration/UC-003-add-letter-date-and-place-in-gramps.md): an address becomes a Gramps place linked to the letter. Tree places are flat text today; a new place should be created under its town and county where those exist.

### Tools and prompts

- Tools: `search_documents`, `get_document_dossier`, `save_document_transcript`, `save_document_reading`, `find_mentions`, `resolve_name`; `get_asset_image` also serves document pages. Specified in [D-DES-006](./DES-006-mcp-tool-specifications.md).
- Prompts: "Read a letter or postcard" and "Mine the correspondence", in [D-DES-007](./DES-007-agent-prompts.md).

### Order of work when letters arrive

1. Upload and tag the scans in Gramps; group multi-page letters.
2. Transcribe: by hand, by text recognition for typescript, or as agent drafts to be checked.
3. Read each letter: parties, date, places, mentions, events.
4. Identify writers and recipients first. A handful of correspondents will account for most letters.
5. Build each correspondent's timeline of addresses and whereabouts.
6. Learn the names in use, and apply them to the photograph captions.
7. Resolve mentions, nearest relatives first.
8. Match references to photographs; compare hands with captions.
9. Propose events and people the tree lacks.

Steps 4 to 6 pay off quickly, because they settle the writer of many captions at once.

### Privacy

Letters are more personal than photographs. They may concern living people and private matters.

- The brief states whether letters after a given year, or mentioning living people, are in scope.
- A page image returned by a tool goes to the agent's model provider, as photographs do. A transcript sent as text does too.
- Evidence quotes only the words needed.
- Outside research uses names of places and institutions, not the content of letters.

## Open questions

- **Grouping.** One Gramps source per letter is proposed. If you would rather keep letters as bare media objects, pages can be grouped by a naming pattern or by an `asset-set`-style hypothesis instead.
- **Tags.** Whether you are willing to tag scans `Letter`, `Postcard`, `Envelope` on upload. Without tags, every non-Immich media object is assumed to be a document.
- **Who transcribes.** If you transcribe by hand, the agent only reads. If the agent drafts, someone has to check the drafts; an unchecked draft limits what its evidence can support.
- **Where the reading lives.** A database table is proposed. The alternative is a Gramps note of type `Analysis` holding the same content, which keeps everything in the tree at the cost of clutter.
- **Citations.** Letters make the case for sources and citations in Gramps stronger than photographs do (open question 6 in [D-DES-001](./DES-001-problem-and-approach.md)).
- **Media paths.** Where uploaded scans sit and how they are named is set by Gramps ([G-DES-003](../gramps-integration/DES-003-family-postgres-and-gramps-api.md)); to confirm with the first upload.
- **Picture postcards.** Whether new picture postcards go to Immich (for the picture and any faces) with the message side as a reverse, to Gramps as letters, or both. Proposed: Immich if the picture shows people or a family place; otherwise Gramps.
