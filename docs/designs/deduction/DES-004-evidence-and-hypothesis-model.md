# D-DES-004: Evidence and hypothesis model

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).

## Goals / non-goals

**Goals**

- Define the records the agent creates while reasoning, so that work is resumable, explainable and reversible.
- Define the life cycle from observation to a change in Immich or Gramps.
- Define the checks the server runs, and where the records are stored.

**Non-goals**

- A general knowledge graph. The model holds only what identification needs.
- Replacing `person_links` or `asset_media_links`. Those remain the record of links ([ADR-0007](../../adr/0007-gramps-immich-integration.md)).

## Design

### Records

```mermaid
flowchart LR
  scope[Scope brief] --> evidence[Evidence]
  analysis[Asset analysis<br/>cached on the media] --> evidence
  reading[Document reading<br/>letters and postcards] --> evidence
  reference[Reference<br/>studios, fashions, name forms] --> evidence
  evidence --> hypothesis[Hypothesis]
  hypothesis -->|depends on| hypothesis
  question[Question] -->|answer becomes| evidence
  hypothesis --> decision[Decision<br/>by a person]
  decision --> application[Application<br/>writes and audit]
  application --> immich[(Immich)]
  application --> gramps[(Gramps)]
  application --> links[(person_links)]
```

| Record | What it is | Lives in |
|--------|------------|----------|
| Scope | The brief for an investigation | `family_integration` |
| Asset analysis | What was read from one photograph: transcription, date window, scene, faces, physical form | Immich asset metadata ([D-DES-005](./DES-005-image-dating-and-analysis-cache.md)) |
| Document transcript | The text of a letter or postcard | A Gramps note of type `Transcript` on the media ([D-DES-008](./DES-008-letters-and-postcards.md)) |
| Document reading | What a letter says, in structured form: parties, date, places, mentions, events | `family_integration` |
| Reference | Reusable research not tied to one photograph: a studio's trading years, a fashion's period, a nickname | `family_integration` |
| Evidence | One observation, with its source and what it is about | `family_integration` |
| Hypothesis | A claim that cites evidence | `family_integration` |
| Question | Something a person could settle | `family_integration` |
| Application | The writes made for an accepted hypothesis, with before and after values | `family_integration` |

### Subjects

Evidence and hypotheses refer to subjects by type and identifier.

| Subject | Identifier |
|---------|------------|
| `asset` | Immich asset UUID |
| `face` | Immich face UUID |
| `immich-person` | Immich person UUID; a named person or an unnamed cluster |
| `tree-person` | Gramps handle, with the Gramps ID kept for display |
| `tree-family` | Gramps family handle |
| `tree-event` | Gramps event handle |
| `set` | Identifier of an accepted asset-set hypothesis |
| `document` | A letter or postcard: a Gramps media or source handle, or the Immich asset of a postcard's picture side |
| `mention` | One reference to a person in a document or caption: the document or asset, and the mention identifier from its reading |

### Evidence

| Field | Content |
|-------|---------|
| `id` | UUID |
| `kind` | See below |
| `subjects` | One or more subjects the observation is about |
| `statement` | One sentence in plain words |
| `data` | Structured detail for the kind: the rank, the shared assets, the transcribed text |
| `source` | Where it came from: a tool name and arguments, a URL with access date, or a person's name |
| `strength` | `weak`, `moderate`, `strong`, `conclusive` |
| `independenceKey` | Items with the same key count once: the sitting, the print, the inscription |
| `assumes` | Hypotheses this observation depends on, for example the date window used for an elimination |
| `recordedBy`, `recordedAt` | The agent session or person |

**Kinds**

| Kind | Example | Rules |
|------|---------|-------|
| `inscription` | Words on the print, front or back | T1 to T8 |
| `annotation` | A later description by a curator | T7 |
| `testimony` | A living person's statement | |
| `face-rank` | Person P is ranked 1 of 114 for this face | F1 to F7 |
| `face-cluster` | Immich placed these faces in one cluster | F6 |
| `co-occurrence` | Cluster U shares 6 photographs with person P | C1 to C7 |
| `family-structure` | The group fits family F in 1912 | G1 to G6 |
| `tree-fact` | P was born in 1905 and died in 1984 | H1 to H3 |
| `elimination` | P fails the age rule for this window | H1 to H9 |
| `provenance` | Same pouch; same print size; adjacent scans | P1 to P8 |
| `visual` | The agent's reading of the image: apparent age, clothing, setting | D rules |
| `research` | An outside source: studio dates, a fashion reference | D rules |
| `derived` | Follows from an accepted hypothesis | H8 |
| `letter` | What a letter or postcard states: "Ned writes from Paignton on 3 March that Aunt Nell visited". `data` records whether the writer speaks first-hand or reports, and whether the transcript is a draft. | M1 to M14 |
| `name-match` | A name as written agrees with a person, with the grade of the match and how many others match | N1 to N11 |
| `handwriting` | The hand on this caption resembles the hand of that letter | M11 |

Evidence says what was observed. Whether it supports or opposes a claim is stated where a hypothesis cites it, because the same observation can support one candidate and oppose another.

### Hypothesis

| Field | Content |
|-------|---------|
| `id` | UUID |
| `type` | See below |
| `subjects` | What the claim is about |
| `claim` | Structured content for the type |
| `summary` | One sentence |
| `evidence` | List of `{ evidenceId, bearing: supports or opposes, note }` |
| `alternatives` | Candidates considered, each with the reason it ranked lower. Always includes "not recorded yet" for identity types. |
| `confidence` | `very-low`, `low`, `normal`, `high`, `very-high` ([D-DES-003](./DES-003-deduction-logic.md)) |
| `dependsOn` | Accepted hypotheses this one needs to be true |
| `checks` | Result of the last server check: passed, warnings, violations |
| `status` | See life cycle |
| `scopeId` | The investigation it belongs to |
| `proposedBy`, `proposedAt`, `decidedBy`, `decidedAt`, `decisionNote` | |

**Types**

| Type | Claim | Applied as |
|------|-------|-----------|
| `face-is-person` | A face belongs to an existing Immich person | Assign the face (`PUT /api/faces/{personId}`) |
| `cluster-is-person` | An unnamed cluster is an existing named person | Merge the cluster into the person |
| `name-cluster` | An unnamed cluster, or a set of isolated faces, is a new person with this name | Create or rename the Immich person; assign the faces |
| `same-person` | Two Immich people are one | Merge. Not reversible. |
| `person-link` | An Immich person is this tree person | The existing link flow: `person_links` row, Gramps attribute, media attached ([G-DES-001](../gramps-integration/DES-001-person-link-and-face-assign.md)) |
| `new-tree-person` | The tree lacks this person; create them with these details and relationships | Create the Gramps person, attach to a family if known, add a note with the reasoning, then link |
| `asset-date` | The photograph dates from this window | Mark the cached analysis accepted; optionally set the Gramps media date and the Immich capture date (open question 5 in [D-DES-001](./DES-001-problem-and-approach.md)) |
| `asset-place` | The photograph was taken at this place | Record on the analysis; optionally a tag or a Gramps place |
| `asset-event` | The photograph shows this tree event, or a new one | Record on the analysis; optionally attach the media to the event in Gramps |
| `asset-set` | These photographs are one sitting, occasion or film | Ledger only; no external write |
| `asset-pair` | This scan is the reverse of that photograph | Ledger only; optionally an Immich stack |
| `not-person` | This face or cluster is not this person | Ledger only; prevents the proposal recurring |
| `not-a-face` | This detection is not a person present in the scene | Delete the face |
| `name-correction` | An Immich person's name should read differently: a spelling, a `???` filled in, a maiden name or nickname added | Rename the Immich person, in the convention ([D-DES-009](./DES-009-names-and-transcription-conventions.md)); for a linked person, optionally set the nickname, call name or married name in Gramps |
| `document-date` | A letter or postcard was written on this date or in this window | Set the Gramps media date, as exact, estimated or a range |
| `document-parties` | The writer and recipients of a document are these people | Link the people to the media in Gramps; title the source |
| `mention-is-person` | A name or kinship word in a document or caption refers to this person | Link the person to the media in Gramps; for a caption, ledger only |
| `tree-event` | The tree lacks an event that a letter or caption establishes: a residence at an address, a birth, a marriage, a visit | Create the Gramps event with date, place and participants, citing the document |
| `document-refers-to-asset` | A letter encloses or describes this photograph | Append a line to the Immich description; a note in Gramps if the photograph has a media object |
| `same-hand` | The writer of a caption or inscription is the writer of these letters | Ledger only; then used to resolve kinship words in that hand |

The correspondence types are explained in [D-DES-008](./DES-008-letters-and-postcards.md).

### Life cycle

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> proposed: check passes
  draft --> withdrawn
  proposed --> accepted: a person accepts
  proposed --> rejected: a person rejects
  proposed --> deferred: needs more
  deferred --> proposed
  proposed --> superseded: a better hypothesis replaces it
  accepted --> applied: writes succeed
  applied --> reverted: undone
  accepted --> invalidated: something it depends on fell
  applied --> invalidated
```

- `draft`: the agent is still gathering evidence. Not shown for review.
- `proposed`: checks pass and confidence is Normal or above. Shown for review.
- `accepted`: a person agreed. Only this state can be applied.
- `applied`: the writes are done and recorded.
- `invalidated`: a hypothesis it depended on was rejected or reverted. It returns to review; nothing is undone automatically.

Accepting an identity for a face closes other open identity hypotheses for that face as `superseded` (H5).

### Server checks

Run by the `check_hypothesis` tool and again before any write. Violations block; warnings are shown.

| Check | Applies to | Result |
|-------|-----------|--------|
| Subjects exist | All | Violation if a face, person or asset is gone |
| Lifespan (H1) | Identity types with a tree person | Violation outside the window; warning if the window is not yet accepted |
| Age (H2) | Identity types where a face observation exists | Warning outside tolerance; violation if far outside |
| Once per photograph (H4) | `face-is-person`, `cluster-is-person`, `name-cluster`, `same-person` | Violation if the person would appear twice in one photograph |
| One identity (H5) | `face-is-person` | Violation if the face is already assigned to a different accepted identity |
| One-to-one link (H6) | `person-link`, `new-tree-person` | Violation if either side is linked elsewhere |
| No circle | All | Violation if `dependsOn` leads back to itself |
| Dependencies stand | All | Violation if a dependency is not accepted or applied |
| Independence | All | Warning if cited evidence shares an independence key but is counted as several |
| Evidence floor | All | Violation if confidence is Normal or above with no evidence of strength moderate or better |
| Alternatives present | Identity types | Warning if "not recorded yet" was not considered |
| Not already rejected | All | Warning if the same claim was rejected before and no new evidence is cited |
| Privacy | Types that write to Gramps | Warning if the tree person is private or living, according to the brief |
| Uncertain reading | All | Violation if confidence is Normal or above and the only evidence rests on text inside uncertainty marks, or on a name with unknown parts |
| Draft transcript | Types citing `letter` evidence | Warning if the transcript is an unchecked draft; such evidence counts as moderate at most |
| Name form | `name-correction`, `new-tree-person` | Violation if the proposed Immich name does not parse in the convention, or if uncertainty marks would be written into Gramps |
| Doubt kept | `name-correction` | Warning if the correction removes a `?` or `???` without evidence that resolves it |
| Writer alive | `document-parties`, `mention-is-person` | Violation if the person was not alive on the document's date (H1) |

### Decisions

Who may accept is open question 3 in [D-DES-001](./DES-001-problem-and-approach.md). In either form the decision records who decided, when, and a note. The agent is instructed to call the decision tool only on an explicit instruction naming the hypothesis.

### Applications

One application per accepted hypothesis.

| Field | Content |
|-------|---------|
| `id` | UUID |
| `hypothesisId` | |
| `steps` | Ordered list: system, action, target, value before, value after, reversible or not, external reference such as a Gramps transaction number |
| `status` | `planned`, `applied`, `failed`, `reverted` |
| `appliedBy`, `appliedAt` | |

Rules:

- A dry run returns the planned steps and writes nothing. It is the default.
- Steps run in order. If one fails, completed steps are reverted where possible and the failure is recorded.
- Writes to Immich go through the target key ([ADR-0002](../../adr/0002-curator-operator-and-target.md)).
- Reverting uses the before values: reassign or unassign a face, rename a person, delete a created link. Gramps steps use the transaction undo endpoint. A merge of Immich people cannot be reverted and is marked so in the plan.
- Descriptions are appended to, never replaced. A Gramps date or description that is already set is left alone ([G-DES-002](../gramps-integration/DES-002-media-reference-and-metadata.md)).

### Storage

Per-photograph analyses are attached to the media in Immich. Everything else is in `family_integration`, beside the link tables. A sketch, to be finalised in the development plan:

```sql
CREATE TABLE deduction_scope (
  id uuid PRIMARY KEY,
  ref text UNIQUE,                   -- short reference, e.g. '7K2Q'; quotable in a prompt (D-US-004)
  title text NOT NULL,
  brief jsonb NOT NULL,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One agent visit to an investigation (D-UC-009). Opened and closed by the
-- session tools (D-DES-006 §37–38); the findings view lists these rows.
CREATE TABLE deduction_session (
  id uuid PRIMARY KEY,
  scope_id uuid NOT NULL REFERENCES deduction_scope (id),
  agent text NOT NULL,               -- client and model label as given
  intent text,                       -- what the visit set out to do
  summary text,                      -- closing summary (prompt 15)
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);

CREATE TABLE deduction_evidence (
  id uuid PRIMARY KEY,
  scope_id uuid REFERENCES deduction_scope (id),
  session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL,
  kind text NOT NULL,
  statement text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  source jsonb NOT NULL,
  strength text NOT NULL,
  independence_key text,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deduction_hypothesis (
  id uuid PRIMARY KEY,
  scope_id uuid REFERENCES deduction_scope (id),
  session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL,
  type text NOT NULL,
  claim jsonb NOT NULL,
  summary text NOT NULL,
  alternatives jsonb NOT NULL DEFAULT '[]',
  confidence text NOT NULL,
  checks jsonb,
  status text NOT NULL DEFAULT 'draft',
  proposed_by text NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  decided_by text,
  decided_at timestamptz,
  decision_note text
);

-- What each record is about. One row per subject.
CREATE TABLE deduction_subject (
  owner_kind text NOT NULL,          -- 'evidence' | 'hypothesis' | 'question'
  owner_id uuid NOT NULL,
  subject_type text NOT NULL,        -- 'asset' | 'face' | 'immich-person' | 'tree-person' | ...
  subject_id text NOT NULL,
  PRIMARY KEY (owner_kind, owner_id, subject_type, subject_id)
);
CREATE INDEX deduction_subject_lookup ON deduction_subject (subject_type, subject_id);

CREATE TABLE deduction_hypothesis_evidence (
  hypothesis_id uuid NOT NULL REFERENCES deduction_hypothesis (id) ON DELETE CASCADE,
  evidence_id uuid NOT NULL REFERENCES deduction_evidence (id),
  bearing text NOT NULL,             -- 'supports' | 'opposes'
  note text,
  PRIMARY KEY (hypothesis_id, evidence_id)
);

-- Covers both a hypothesis depending on a hypothesis, and evidence assuming one.
CREATE TABLE deduction_dependency (
  owner_kind text NOT NULL,          -- 'evidence' | 'hypothesis'
  owner_id uuid NOT NULL,
  depends_on uuid NOT NULL REFERENCES deduction_hypothesis (id),
  PRIMARY KEY (owner_kind, owner_id, depends_on)
);

CREATE TABLE deduction_question (
  id uuid PRIMARY KEY,
  scope_id uuid REFERENCES deduction_scope (id),
  session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL,
  question text NOT NULL,
  for_whom text,
  would_settle jsonb NOT NULL DEFAULT '[]',   -- hypothesis ids
  status text NOT NULL DEFAULT 'open',
  answer_evidence_id uuid REFERENCES deduction_evidence (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deduction_reference (
  kind text NOT NULL,                -- 'studio' | 'fashion' | 'format' | 'uniform' | 'postal' | 'name-form' | 'place'
  key text NOT NULL,                 -- normalised, e.g. 'scott galloway|torquay'
  value jsonb NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, key)
);

-- The structured reading of a letter or postcard. The transcript itself is a Gramps note.
CREATE TABLE deduction_document_reading (
  document_id text PRIMARY KEY,      -- Gramps media or source handle, or 'immich:<asset id>'
  transcript_hash text NOT NULL,     -- a changed transcript marks the reading stale
  reading jsonb NOT NULL,            -- parties, date, places, mentions, events, hand
  method jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deduction_application (
  id uuid PRIMARY KEY,
  hypothesis_id uuid NOT NULL REFERENCES deduction_hypothesis (id),
  steps jsonb NOT NULL,
  status text NOT NULL,
  applied_by text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);
```

Identifiers of Immich and Gramps objects are stored as text and are not foreign keys, since those objects live in other systems. The existence check covers them.

### Short references and sessions

- `ref` is a short unique code (four characters, unambiguous alphabet, no `0/O/1/I`), generated on creation and never reused. It names the investigation in prompts ("continue 7K2Q") and on the Curator card. MCP tools that take an investigation accept `ref` or the UUID.
- A **session** is one agent visit. The agent opens it on starting work in an investigation and closes it with a summary (charter and prompt 15, [D-DES-007](./DES-007-agent-prompts.md)). Evidence, hypotheses, and questions recorded while a session is open store that session in `session_id`. `recorded_by` and `proposed_by` stay the name of the agent or person. The findings view ([D-DES-011](./DES-011-investigation-findings-view.md)) counts each visit from `session_id`.
- An unclosed session (the chat was abandoned) is closed implicitly by the next session's opening, with the summary `(not closed)`.

### The operator's notes

Ian's notes from the findings view are **evidence**, not edits: kind `annotation` (about a photograph or face) or `testimony` (what a person remembers or decides to assert), `recorded_by` the operator, subjects as chosen. Agent records are immutable to the view, matching the open-questions answer that a correction is a new item. This keeps "who said what" intact when a revisit re-reads the ledger.

### Carrying the reasoning into Gramps

When a hypothesis that touches Gramps is applied, a short summary travels with it so the tree explains itself without curator:

- A note on the person: the claim, the confidence, the photographs, and the hypothesis identifier.
- For a new person: estimated dates are entered as estimated, using the Gramps date quality, never as exact.
- Names go into Gramps in its own fields: given names, birth surname, married name as an alternate name, nickname, call name. The marks of the Immich convention (`???`, `(nee …)`, `(aka …)`, `?`) are never written into the tree ([D-DES-009](./DES-009-names-and-transcription-conventions.md)).
- A fact taken from a letter cites the letter.
- If sources and citations are adopted (open question 6 in [D-DES-001](./DES-001-problem-and-approach.md)): one source for the photograph collection, a citation per photograph, with the Gramps confidence set from the hypothesis confidence.

## Open questions

- Whether evidence should be immutable. Proposed: yes; a correction is a new item and the old one is marked replaced.
- Whether a reverted application should return its hypothesis to `proposed` or to `rejected`. Proposed: `proposed`, with the reason noted.
- How long drafts are kept. Proposed: until withdrawn; a session summary lists stale drafts.
