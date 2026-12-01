# D-DES-011: Investigation findings view

**Traces to:** [D-US-004](../../user-stories/deduction/US-004-review-investigation-findings.md), [D-UC-009](../../use-cases/deduction/UC-009-review-investigation-findings.md)

## Goals / non-goals

**Goals**

- Show an investigation's findings in Curator: sessions, evidence with thumbnails, hypotheses, questions.
- Let Ian add notes that are stored as his own evidence.
- Show the short reference so a revisit prompt can quote it.

**Non-goals**

- Editing or deleting the agent's evidence and hypotheses.
- Accepting or rejecting hypotheses from this view (open question 3 in [D-DES-001](./DES-001-problem-and-approach.md) stands).
- A new image store. Thumbnails come from Immich through the existing proxy routes; nothing is copied.
- Replacing the brief editor ([D-DES-010](./DES-010-investigations-ui.md)).

## User interface

The investigation modal from [D-DES-010](./DES-010-investigations-ui.md) gains two tabs: **Brief** (the existing editor) and **Findings**.

**Header** adds the short reference (`7K2Q`), styled as copyable, with the hint *"say 'continue 7K2Q' in Cursor to revisit"*.

**Findings tab, top to bottom:**

| Section | Content |
|---------|---------|
| Visits | One row per session, newest first: started/ended, agent label, closing summary, counts added (evidence, hypotheses, questions). Collapsed beyond the latest three. |
| Hypotheses | Card per hypothesis: type badge, summary, confidence, status, proposed date. Expanding shows cited evidence (statement + bearing) and alternatives. |
| Evidence | Grid grouped by subject. Each tile: thumbnail (face crop via the face proxy when the subject is a face; asset thumbnail otherwise), the `statement` as caption, kind and strength badges, recorded-by and date. Hover or tap enlarges in a lightbox (the same preview primitives as Explore). Ian's items are visually marked as his. |
| Questions | Open first: question, for whom, what it would settle, linked assets. |
| Add a note | A text field plus an optional subject picker (an asset or face already cited, or the whole investigation). Saves as evidence, kind `annotation` (observation about a photograph or face) or `testimony` (what a person remembers), `recorded_by` Ian. |

**Missing subjects:** if a cited face or asset is gone from Immich, the tile shows a placeholder and the caption; nothing is deleted.

**Volume:** sections paginate at 50; evidence defaults to the latest session with a control to show all.

## Server / data flow

Read model joins the existing ledger; no new findings tables.

| Method | Path | Behaviour |
|--------|------|-----------|
| GET | `/api/investigations/[id]/findings` | Sessions, hypotheses (with evidence links), evidence (with subjects), questions, in one payload |
| POST | `/api/investigations/[id]/notes` | Insert evidence (kind `annotation` \| `testimony`, recorded_by from the operator), subjects as chosen |

Thumbnails use the existing Immich proxy routes (asset thumbnail; face crop as used by People). No image bytes are stored in `family_integration`.

Sessions and the short reference are stored per [D-DES-004](./DES-004-evidence-and-hypothesis-model.md) (`deduction_scope.ref`, `deduction_session`). The MCP tools that open and close sessions are [D-DES-006](./DES-006-mcp-tool-specifications.md) §37–38.

## Open questions

- Whether hypotheses should be decidable from this view once open question 3 in [D-DES-001](./DES-001-problem-and-approach.md) is settled; the layout leaves room for Accept / Reject on the hypothesis card.
- Whether Ian's note should be able to **oppose** a hypothesis directly (a bearing picker), or stay plain evidence until the agent cites it. Proposed: plain evidence first.
