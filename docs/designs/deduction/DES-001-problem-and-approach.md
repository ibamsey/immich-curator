# D-DES-001: Identifying people in photographs: problem and approach

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md), [D-US-003](../../user-stories/deduction/US-003-compare-faces-by-distance.md), [D-UC-001](../../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-008](../../use-cases/deduction/UC-008-find-similar-faces.md).

## Goals / non-goals

**Goals**

- Work out who each face in the collection is, using every source available: inscriptions, descriptions, face similarity, who appears with whom, the family tree, places, dates, the physical prints, and letters and postcards as they are scanned and transcribed.
- Read names as they were actually typed: short forms, misspellings, unknown and doubtful parts, maiden names and nicknames.
- Record the reasoning, so that a later session or another person can see why a name was proposed.
- Create the person records that are missing, and link Immich people to Gramps people.
- Let you narrow each investigation with background information: families, places, dates, collections.

**Non-goals**

- Naming people automatically without a human decision.
- Asking a language model to recognise a face. Face comparison is Immich's job (see "Division of labour").
- Replacing the curator web interface for naming faces. The agent prepares proposals; the interface and the existing link flow ([G-DES-001](../gramps-integration/DES-001-person-link-and-face-assign.md)) remain.
- Genealogical research beyond what is needed to identify a person in a photograph.

## The problem in numbers

Read from the live systems on 2026-11-21. Detail is in [D-DES-002](./DES-002-data-sources-and-findings.md).

| Measure | Value |
|---------|-------|
| Photographs (all scans of prints) | 348 |
| Detected faces | 1,242 |
| Faces on a named Immich person | 419 (34%), across 101 names |
| Faces in an unnamed Immich cluster | 48, across 13 clusters |
| Faces with no person at all | 775 (62%) |
| Photographs with every face named | 88 |
| Photographs partly named | 84 |
| Photographs with faces and no names | 116 |
| Photographs with no face (reverses, postcards, documents) | 60 |
| Photographs with a description | 112 (32%) |
| Named Immich people linked to a Gramps person | 12 of 101 |
| Gramps people | 2,008; of the 1,787 with a birth year, 137 were born in 1880 or later |

Three things follow from these numbers.

1. **Most of the work is isolated faces.** Immich only forms a cluster when a face has enough close matches. With a small library, most people appear too rarely, so 62% of faces belong to no one.
2. **The tree and the photographs overlap only partly.** The tree is mostly ancestors: 92% of its dated people were born before 1880. The photographs are mostly of the twentieth century. Many photographed surnames (French, Scragg, Partridge, Hannaford, Nosworthy, Axford) do not occur in the tree at all. The right answer for a face is often "someone who is not in the tree yet".
3. **Nothing is dated or located by the files.** Every capture date is the scan date. There is no location data. Dates and places have to be deduced.

A fourth point does not show in the counts. **Names in Immich cannot be compared with the tree as text.** `Ned Bamsey` is the tree's Edward Bamsey; `Geoffery Bamsey` is Bernard Geoffrey Bamsey; `Matilda Brain` is Caroline Matilda Halliday. A quarter of the names are something other than a plain given name and surname: they carry the marks of a loose convention (`???`, `(nee …)`, `(aka …)`, question marks), a title, or are a single word. See [D-DES-009](./DES-009-names-and-transcription-conventions.md).

## What makes it tractable

- **Anchors exist.** 101 named people with 419 faces, and 172 photographs with at least one name, give a starting network.
- **The same people recur.** 698 pairs of named people appear together; 84 pairs appear together more than once. One couple shares 22 photographs. (One captioned group of 35 people accounts for most of the pairs seen only once, so large groups are down-weighted.)
- **Text is rich where it exists.** Of 112 descriptions, 36 state a year, 27 quote an inscription, 14 name a studio or photographer, 9 use a kinship word, and 4 state an age.
- **The tree answers structural questions quickly.** Who was alive in a year, how old they were, who their relatives were, where they had events.
- **The prints carry physical evidence.** Print size, the bag and pouch they were kept in, and the order they were scanned in.
- **You can supply scope.** A brief that says "these families, this region, these decades" removes most of the tree from consideration before any reasoning starts.
- **Letters are coming.** A collection of letters and postcards is to be scanned into Gramps and transcribed. A letter has a known writer, recipient, date and address, which is exactly what photograph captions lack. See [D-DES-008](./DES-008-letters-and-postcards.md).

## Approaches considered

| Approach | What it gives | Limits | Use |
|----------|---------------|--------|-----|
| Face similarity alone | Fast candidates for a face against named people | Immich exposes rank only, not distance; relatives resemble each other; people change with age; nothing for a person with no named photograph | One signal among several |
| Constraint elimination against the tree | Removes everyone who was dead, unborn, the wrong age or the wrong sex at the photograph's date | Needs a date; only covers people in the tree | Core |
| Reading the text | Names, dates, ages, senders and recipients, studios | Only a third of photographs have any; kinship words depend on who wrote them | Core, done first |
| Reading names by their convention | Candidates for a name through short forms, other given names, spelling, and maiden and married surnames | A short form fits several people; unknown parts prove nothing | Core; a server-side parser, not left to the agent |
| Reading letters and postcards | Writer, recipient, date, address; people and events mentioned; the names a family used; references to photographs; handwriting | Not yet scanned; handwriting must be transcribed and checked; what a writer reports may be second-hand | Core once available; settles who wrote the captions |
| Co-occurrence network | Households, couples, friendship circles; narrows an unknown to the circle of the known people beside them | Suggests a group, rarely one person | Core |
| Family composition matching | Fits a group of adults and children of given ages to a family in the tree at a year | Needs apparent ages and a date window; only families in the tree | Strong for small family groups |
| Event reconstruction | Groups photographs from one occasion or one film, then carries dates and identities across the group | Grouping signals are individually weak | Core, multiplies everything else |
| Dating from attire, hair and print format | A date window for an undated photograph | A window of ten years or more; dates the fashion, and a print can be a later copy | Supporting; cached per photograph |
| Place from studio, landmark or text | Narrows to families of a region | Resort studios photographed visitors | Supporting |
| Asking people who know | Often decisive | Costs their time | Targeted: ask the questions that unlock the most |
| Face embeddings read from the Immich database | True distances between any two faces; clustering of isolated faces | [ADR-0010](../../adr/0010-readonly-immich-face-search.md): read-only `face_search`; snapshots do not hold vectors | `find_similar_faces`, `cluster_unknown_faces` |

No single approach is enough. They are complementary: text and testimony give certainty for a few faces, elimination and co-occurrence shrink the candidate list for many, and face similarity chooses within a short list.

## Proposed approach

### An evidence ledger with hypotheses

The agent does not jump from a photograph to a name. It works in three layers, each stored:

1. **Evidence.** Small observations with a source: an inscription, a statement in a letter, a similarity rank, a shared photograph, a tree fact, a research finding.
2. **Hypotheses.** Claims that cite evidence: "this face is this person", "these two Immich people are one", "this person is this tree person", "this photograph dates from 1921 to 1927", "these photographs are one occasion", "the Ned who signed this letter is this person", "this name should read Geoffrey". Each has a confidence and lists the alternatives considered.
3. **Decisions and writes.** A person accepts or rejects a hypothesis. Only an accepted hypothesis can change Immich or Gramps.

This gives three properties that matter for a long, interrupted investigation: work resumes where it stopped, every name can be traced to its reasons, and a wrong step can be found and undone. The model is specified in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md).

### Division of labour

| Party | Does | Does not |
|-------|------|----------|
| MCP server (curator) | Joins Immich and Gramps data, parses names and matches them by rule, computes eliminations, stores evidence, hypotheses and cached analyses, enforces the rules, performs writes | Call a language model, guess |
| Agent (the model in Cursor or another MCP client) | Reads images and text, transcribes handwriting as a draft, describes what it sees (apparent age, attire, setting), researches studios and fashions, weighs evidence, drafts hypotheses, asks questions | Recognise faces, compare names as text, write without an accepted hypothesis |
| Immich | Detects faces, compares faces, clusters | Explain or score its matches |
| Gramps | Holds people, families, events, places, relationships | Know about faces |
| You | Set scope, answer questions, accept or reject | |

The agent's model must not be asked to say who a face is from its appearance. Vision models are unreliable at this and are generally built to decline it. The agent describes; Immich compares; the tree and the text constrain.

### Working loop

Each investigation follows the same order. The reasoning behind each phase is in [D-DES-003](./DES-003-deduction-logic.md).

1. **Scope.** Load the brief ([template](./scope-brief-template.md)). Everything after this works inside it.
2. **Hygiene.** Read every name by the convention, list the doubtful ones, merge duplicate names, pair fronts with reverses, note duplicate prints, set aside false faces.
3. **Harvest the text.** Transcribe and classify every description and inscription in scope. When letters are available, read them too: who wrote to whom, when, from where, and whom they mention. This yields the certain facts and the names the family used.
4. **Date and place every photograph.** Explicit dates first, then deduced windows. Cache each result on the photograph.
5. **Group photographs into sets.** Same sitting, same occasion, same film.
6. **Expand from anchors.** For unknown faces beside known people: eliminate, rank, match families, check the network.
7. **Decide what cannot be decided.** Record the open question for a person who might know.
8. **Review and apply.** You accept or reject; accepted hypotheses are written to Immich and Gramps.
9. **Repeat.** Each accepted name is a new anchor.

### Strategy by size of group

| Photograph | Share of library | Approach |
|------------|------------------|----------|
| No face | 60 | Read as documents: reverses, postcards, captions. They supply text for their partner photograph. |
| 1 to 2 faces | 159 | Portraits. Text and studio matter most. Good sources of reference faces at a known age. |
| 3 to 12 faces | 112 | Family and friend groups. Family composition, couples, co-occurrence. The most productive class. |
| 13 to 25 faces | 13 | Weddings and gatherings. Start from the couple and work outward by kinship. |
| More than 25 faces | 4 (largest 58) | School, club, parade. Use the caption for date and place, name only faces with strong matches, leave the rest. |

### Safeguards

- **No write without an accepted hypothesis.** The write tools take a hypothesis identifier, not free-form instructions.
- **Checks run on the server.** Lifespan, age, uniqueness within a photograph and circular reasoning are tested by code, not left to the agent's care.
- **Dry run first.** Every write shows its plan before it runs.
- **Irreversible actions are marked.** Merging two Immich people cannot be undone through the API, so it needs an explicit second confirmation.
- **Nothing is overwritten.** Descriptions are appended to. Existing Gramps dates are left alone ([G-DES-002](../gramps-integration/DES-002-media-reference-and-metadata.md)).
- **Privacy.** Tree people marked private, and living people, are treated according to the brief. External research uses text queries, not uploaded photographs. Letters are more personal than photographs; the brief says which are in scope.
- **Doubt stays visible.** A reading in brackets or with a question mark cannot carry a hypothesis on its own. Names keep their `?` and `???` until evidence removes them. An agent's transcript is a draft until a person checks it.

## Proposed story and use cases

To be written into `docs/user-stories/` and `docs/use-cases/` at the start of the development plan.

**Story (draft).** As the family's curator, I want an assistant that reasons over the photographs and the tree to propose who the unnamed people are, with its reasons, so that I can confirm names quickly and the people end up recorded and linked in both Immich and Gramps.

The story should also say that the assistant uses letters and postcards held in Gramps, and reads names as loosely as they were typed. It builds on [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md), in which a letter identifies a person in a photograph.

| Use case (draft) | Summary |
|------------------|---------|
| Set the scope of an investigation | Supply families, places, dates and collections; the assistant confirms what is in scope |
| Survey a collection | See how much is identified and where the most productive unknowns are |
| Date and place a photograph | Get a date window and place with reasons, saved on the photograph |
| Propose an identity for a face or cluster | Get ranked candidates with evidence, including "not in the tree" |
| Review and decide proposals | Accept, reject or defer; accepted proposals are applied to Immich and Gramps |
| Answer the assistant's questions | Supply what a relative remembers; the answer becomes evidence |
| Reconcile the names | See how each loose name was read, which are duplicates, which match the tree, and which should be corrected |
| Read a letter or postcard | Get a draft transcript and a reading of who wrote to whom, when, from where, and whom it mentions |
| Use the letters | See what the letters establish: addresses, names in use, events, photographs referred to, who wrote the captions |

## Open questions

These need your decision before or during the development plan. Each has a recommendation.

1. **Face embeddings.** **Decided** ([ADR-0010](../../adr/0010-readonly-immich-face-search.md), 2026-11-21): a dedicated read-only role may `SELECT` Immich `face_search` for cosine distances. Ranks stay on the HTTP API (`rank_people_for_face`). Isolated faces are compared with `find_similar_faces` and grouped with `cluster_unknown_faces`. Immich `minFaces` is not changed. The Immich application role is not used.
2. **People who are not relatives.** Neighbours, friends and lodgers appear often. Should they get Gramps records, or stay as Immich people only? Recommendation: Immich only by default, with a Gramps record when you ask for one or when the person is related by marriage.
3. **Who accepts a hypothesis.** Acceptance can be recorded through an MCP tool when you say so in the chat, or only through a review page in curator. The tool is quicker to build; the page is a firmer guarantee that a person decided. Recommendation: tool first, with the decision and your name recorded; add the page later.
4. **Where cached analyses live.** Immich stores arbitrary keyed data per asset (`PUT /assets/{id}/metadata`), which attaches the result to the media itself. The alternative is a table in `family_integration`. Recommendation: Immich asset metadata for per-photograph analyses, the database for cross-photograph reasoning. The write has not been tested with the target key; verifying it is the first task. See [D-DES-005](./DES-005-image-dating-and-analysis-cache.md).
5. **Writing accepted dates back.** An accepted date window could be written to the Immich capture date (so the timeline stops showing scan dates) and to the Gramps media date as an estimated range. Recommendation: Gramps media date yes, when empty; Immich capture date only after you have seen how a mid-window date looks in the timeline.
6. **Sources and citations in Gramps.** The tree has none. Photograph-derived facts could be recorded as citations of a "Family photograph collection" source, using Gramps's own confidence scale. Recommendation: a note on the person at first; citations if you want them. Letters change the balance: a letter is a natural Gramps source, and a multi-page letter needs one to hold its pages together. Recommendation for letters: one source per letter.
7. **Images leaving the server.** Any image a tool returns goes to the agent's model provider. Recommendation: accept this for the agent's own model, and keep external research to text.
8. **Immich text recognition.** The feature is enabled but returned no text for any photograph sampled, including ones with printed studio names. The job may not have run. Worth checking in the Immich administration page; until then transcription is done by the agent.
9. **Who transcribes the letters.** You, Gramps text recognition (typescript only), or the agent as a draft for you to check. An unchecked draft limits what its evidence can support. Recommendation: the agent drafts, you check the letters that matter; the transcript is a Gramps note of type `Transcript` on the scan. See [D-DES-008](./DES-008-letters-and-postcards.md), which lists further questions on grouping pages, tagging scans, and picture postcards.
10. **Ambiguous names.** The convention leaves some names open to two readings: a bracket with neither `nee` nor `aka` (`William Bamsey (Bill)`, `Margret Michelmore (Steemson)`), and a `?` after a name (spelling in doubt, or identity?). Recommendation: the parser flags them and you settle each once. See [D-DES-009](./DES-009-names-and-transcription-conventions.md).
11. **Tidying names.** Whether Immich names should be rewritten cleanly in the convention as they are confirmed, or left as typed. Recommendation: on confirmation only, one hypothesis per name, keeping any doubt that remains.
12. **A tree record with a broken name.** Curator splits an Immich name at its last space when creating a tree person, so `Shelia Bamsey (nee Reed)` became given name `Shelia Bamsey (nee`, surname `Reed)` in Gramps (I0504). Nothing has been changed. Recommendation: fix the splitting in the development plan and correct that record.
