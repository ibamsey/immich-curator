# D-DES-003: Deduction logic

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).

## Goals / non-goals

**Goals**

- Set out the reasoning an agent applies to link faces, people, families, dates and places.
- Say how strong each kind of inference is, and how inferences combine.
- Give a working order and a strategy for each kind of photograph.

**Non-goals**

- Numeric probabilities. The data does not support them; an ordered scale with stated rules is used instead.

Rule identifiers (H1, T3 and so on) are referred to from the tool specifications and prompts.

Rule families and where they are defined:

| Prefix | Family | Defined in |
|--------|--------|-----------|
| H | Eliminations | This document |
| T | Text on and about photographs | This document |
| N | Names and their conventions | [D-DES-009](./DES-009-names-and-transcription-conventions.md) |
| M | Letters and postcards | [D-DES-008](./DES-008-letters-and-postcards.md) |
| F | Faces | This document |
| C | Who appears together | This document |
| G | Family structure | This document |
| P | Prints and their history | This document |
| L | Place | This document |
| D | Dating | [D-DES-005](./DES-005-image-dating-and-analysis-cache.md) |

## Vocabulary

| Term | Meaning |
|------|---------|
| Face | A detected region in one photograph. It is on a named person, in an unnamed cluster, or isolated. |
| Cluster | An unnamed Immich person: faces Immich believes are one individual. |
| Anchor | A face or person whose identity is accepted. |
| Candidate | A possible identity for a face: a named Immich person, a tree person, or "someone not yet recorded". |
| Window | A date interval for a photograph, `from` to `to`, in years. |
| Set | Photographs believed to come from one sitting, one occasion, or one film. |
| Circle | The people around a known person: household, kin, neighbours, friends. |

## Two kinds of rule

**Eliminations** are certain within their assumptions. They remove candidates. A candidate that fails one is out unless the assumption (usually the date window) is wrong.

**Inferences** raise or lower a candidate. Each has a typical strength: weak, moderate, strong or conclusive.

Elimination is cheap and decisive, so it always runs first.

## Eliminations

| Rule | Statement | Notes |
|------|-----------|-------|
| H1 Lifespan | A person in a photograph was alive within its window: born on or before `to`, died on or after `from`. | For a missing death date use the tree's lifespan estimate. Leave a margin of a year at each end. |
| H2 Age | The face's apparent age band must overlap the person's possible ages across the window. | Tolerance: 2 years for small children, 5 for teenagers, 10 for adults, more for a small or blurred face. |
| H3 Sex | Apparent sex must agree with the tree, where it is clear. | Not applied to infants and small children. |
| H4 Once per photograph | One person appears once in a photograph. Two faces in one photograph are two people. | Exceptions: a mirror, a composite print, a framed picture in the background. |
| H5 One identity per face | A face has one identity. | Accepting one hypothesis for a face closes the others. |
| H6 One-to-one links | An Immich person links to at most one tree person, and the reverse. | Already enforced by `person_links`. |
| H7 Medium | A photograph cannot be older than its medium, or newer than the last date the collection was added to. | A colour print is not from 1925. See [D-DES-005](./DES-005-image-dating-and-analysis-cache.md). |
| H8 Consistency | If two faces are the same person, they share an identity. If two faces are named as different people, they are not the same person. | Follows through clusters and accepted "same person" hypotheses. |
| H9 Presence | A person recorded elsewhere on that date was not in the photograph. | From the tree: emigration, military service abroad, a death. Letters supply it far more often (rule M9). |

A failed elimination is recorded as evidence against, with the assumption it depends on. If the window later changes, the elimination is tested again.

## Inferences from text

Text is the best evidence and is read first.

| Rule | Statement | Strength |
|------|-----------|----------|
| T1 Caption order | A caption that lists as many names as there are faces usually runs left to right; with rows, back row first. | Strong when counts match; weak otherwise |
| T2 Addressed inscription | "To X, from Y": Y sent it and is probably pictured or commissioned it. X received it and is probably not pictured. X owned the print, which places it in X's line of the family. | Strong for the relationship; moderate for who is pictured |
| T3 Kinship word | "Mum", "Uncle Fred", "Coralie's cousin" are relative to the writer. Find the writer, then resolve the word through the tree. | Strong once the writer is known |
| T4 Age arithmetic | A stated age with a date gives a birth date. "Aged 2½, Xmas 1916" means born about mid-1914. Search the tree for that birth window. | Strong |
| T5 Name forms | A name as written is rarely the name as recorded. Parse it by the convention, then match through short forms, other given names, spelling, and maiden and married surnames. The rules are N1 to N11 in [D-DES-009](./DES-009-names-and-transcription-conventions.md). | Moderate; a given name alone is weak |
| T6 Studio town | A portrait studio was usually in or near the sitter's home town or market town. | Moderate; weak for seaside resorts, whose studios photographed visitors |
| T7 Who wrote it | A contemporary inscription outranks a later annotation, which outranks a modern guess. A question mark in the text marks a guess. | Sets the strength of everything else in the text |
| T8 Occasion | "Xmas 1916", "wedding", "war declared": an occasion fixes the date and suggests who would be there. | Strong for date |

The writer (T3) matters more than it first appears. Each pouch was probably kept by one household, and most annotations in it were written by one or two people. Knowing whose pouch it was turns "Mum" into a named individual. This belongs in the brief; where it is missing, the agent should deduce it from addressed inscriptions (T2), from handwriting matched to letters (M11), and ask.

**Uncertain readings.** Text inside brackets or followed by a question mark is a reading, not a fact (`[Fidge?]`, `Nell (Pell?)`). It can direct a search. It cannot carry a hypothesis above Low unless something else confirms the reading. The marks are set out in [D-DES-009](./DES-009-names-and-transcription-conventions.md).

## Inferences from names

Names in Immich are loose: short forms, second given names, married surnames, misspellings, unknown parts marked `???`, maiden names in `(nee …)`, nicknames in `(aka …)`, and doubt marked with brackets and question marks. The tree records birth surnames and full given names. Comparing the two as text fails for most of the people already linked.

The rules (N1 to N11) and the parsed form of a name are in [D-DES-009](./DES-009-names-and-transcription-conventions.md). In brief:

- Parse first; the marks are not part of the name.
- `???` matches anything and proves nothing.
- A short form or a doubtful spelling gives candidates, not an identity.
- A woman is matched on her given name with her birth surname or her husband's.
- Every name match is followed by the lifespan and age eliminations.

## Inferences from letters and postcards

A letter names its writer, its recipient, a date and usually an address. It is the strongest source for what the photographs lack. The rules (M1 to M14) are in [D-DES-008](./DES-008-letters-and-postcards.md). In brief:

- Writer and recipient knew each other and were alive on the date; the salutation and signature give the relationship and the names in use.
- An address with a date is a residence; a postmark is a date and a place.
- A person mentioned belongs to the circle of both correspondents.
- A kinship word resolves directly, because the writer is known.
- A letter can place a person at, or away from, an occasion, and can refer to a particular photograph.
- The same hand on a letter and on the back of a print identifies who wrote the caption.

## Inferences from faces

| Rule | Statement | Strength |
|------|-----------|----------|
| F1 First place | The person ranked first for a face is a candidate worth testing. | Moderate. Measured at 86% on faces already named, lower on isolated faces ([D-DES-002](./DES-002-data-sources-and-findings.md)). |
| F2 Short list | A person in the first ten is on the list; a person outside it is unlikely but not excluded. | Weak in both directions |
| F3 Agreement in a cluster | When several faces of a cluster each rank the same person first, the cluster is probably that person. | Strong if the faces come from different occasions; moderate if from one sitting |
| F4 Family resemblance | When the top places are taken by close relatives of each other, the face probably belongs to that family, whoever it is. | Moderate for the family; says nothing about the individual |
| F5 Age distance | Similarity fades over decades. Compare with the candidate's photographs nearest in date; treat a poor rank across forty years as no evidence. | Adjusts F1 and F2 |
| F6 Cluster membership | Faces Immich has put in one cluster are probably one person. | Moderate to strong; check on a contact sheet |
| F7 After elimination | Rank among the candidates that survive elimination means more than rank among everyone. | Raises F1 by one step when the surviving list is short |

Three cautions. Rankings compare with one feature face per person, so a person photographed across a lifetime is poorly represented. A face drawn by hand has no embedding and cannot be ranked. Relatives resemble each other, so a first place for a sibling or parent of the true person is common.

## Inferences from who appears together

| Rule | Statement | Strength |
|------|-----------|----------|
| C1 Companions | An unknown who appears with a known person belongs to that person's circle. The candidate list is the known person's relatives within two or three degrees who pass elimination, plus their recorded associates. | Moderate for the circle |
| C2 Couple | A man and a woman of similar age who appear together repeatedly, especially alone together, are probably a couple. If one is known, the other is their spouse or intended. | Strong after three or more photographs |
| C3 Parent and child | An adult repeatedly holding or beside one child is probably its parent or grandparent. A child's apparent age across dated photographs gives a birth year. | Moderate to strong |
| C4 Peers | Children of similar age together are siblings, cousins or playmates. | Weak for which |
| C5 Communities | People who share many photographs form groups. An unknown inside a group shares its place and period. | Moderate for place and period |
| C6 Separation | Two clusters that appear in one photograph are different people (H4). This splits candidates between look-alike siblings. | Certain |
| C7 Absent member | The person missing from a household group may be behind the camera. | Weak |

## Inferences from family structure

| Rule | Statement | Strength |
|------|-----------|----------|
| G1 Family composition | A group of adults and children, with apparent sexes and ages, is compared with every family in scope at each year of the window. A family whose members fit, with children in the right order and spacing, is a match. | Strong when four or more members fit and no other family does |
| G2 Generations | An elderly person, adults and children together suggest three generations. The elderly person is a parent of one of the adults. | Moderate |
| G3 Wedding | The couple stand at the centre. Nearest them are parents, best man and bridesmaids, who are often siblings. Guests are drawn from both families. A marriage in the tree supplies date, place and the expected guests. | Strong for the couple once the marriage is identified; moderate for placement |
| G4 Order by height | Children arranged by height are usually in order of age. | Moderate |
| G5 Repeated names | Given names recur across generations. A name without a date is not an identity. | A caution; always combine with H1 and H2 |
| G6 Likely guests | At an occasion for person P, the people most likely present are P's household, then parents and siblings, then their spouses and children, then the wider circle. | Sets the order in which to test candidates |

## Inferences from the prints and their history

| Rule | Statement | Strength |
|------|-----------|----------|
| P1 Same sitting | Same backdrop, mount and clothing means one session: same date, and a person in the same clothes is the same person. | Strong |
| P2 Same film | Same print size within about 2 mm, same border and paper, similar scenes: one film or one batch of processing, so the same period and usually the same household. | Moderate for the window; weak for people |
| P3 Same container | Prints kept in one pouch share an owner and tend to concern one line of the family. | Weak to moderate |
| P4 Scan order | Prints scanned one after another were lying together. | Weak |
| P5 Copies | Two prints of one image may carry different inscriptions. Pool their evidence, and count them once. | Strong for pooling |
| P6 Front and back | A scan with no face, made next to a photograph of the same size, is probably its reverse. Its text belongs to the photograph. | Strong when size and order agree |
| P7 Camera owner | Snapshots from a household's own camera mostly show that household and its visitors. | Weak |
| P8 Later copy | A print can be a later copy of an older image. Print format dates the print; clothing dates the sitting. | A caution for dating |

## Inferences from place

| Rule | Statement | Strength |
|------|-----------|----------|
| L1 Place to families | A place, from a studio, a caption, a landmark or a tag, favours people with events there within the window. | Moderate |
| L2 Branches | A distinctive place such as an overseas studio points to the branch that lived there. | Strong when only one branch did |
| L3 Region | The brief may equate a region with counties and towns, since tree places are plain text. | As good as the brief |

Dating rules (D1 to D9) are in [D-DES-005](./DES-005-image-dating-and-analysis-cache.md).

## Combining evidence

### Confidence scale

The scale is Gramps's own five levels, so a result can be carried into a citation unchanged.

| Level | Meaning | Typical basis |
|-------|---------|---------------|
| Very high | Settled | A contemporary inscription naming the only sitter; first-hand testimony from someone who knew them |
| High | Would be surprising if wrong | Two independent strong items, or one strong and two moderate of different kinds; no contradiction; passes all eliminations |
| Normal | More likely than not | One strong item, or two moderate items of different kinds |
| Low | A lead | One moderate item, or several weak ones |
| Very low | A note to self | Speculation recorded so it is not rediscovered |

Hypotheses at Normal or above are offered for review. Lower ones stay in the ledger as leads.

### Independence

Two items count separately only if they could be wrong separately.

- Two copies of one print are one item.
- Five faces from one sitting ranking the same person are one item, slightly strengthened.
- A description that repeats an inscription is the inscription.
- Face rank and co-occurrence are independent. So are text and face rank.
- A letter and a photograph caption are independent, unless the caption was written from the letter.
- Two letters from one writer about one event are one item for the event, and two for the writer's whereabouts.
- A name match is not independent of the text it came from. It says who the text may mean; it adds nothing to whether the text is right.

The kinds of evidence, in rough order of independence from each other: text on photographs, letters, testimony, face similarity, co-occurrence, family structure, tree facts, provenance, visual observation, outside research.

### No circles

Dates are often deduced from identities (a known child's age) and identities from dates (who was alive). Each hypothesis records which accepted hypotheses it depends on. A hypothesis may not rest on something that rests on itself, directly or through a chain. The server checks this ([D-DES-004](./DES-004-evidence-and-hypothesis-model.md)).

### Keep the alternatives

- Every identity hypothesis lists the candidates considered and why each lost.
- **"Not in the tree" is always a candidate.** On present figures it is the commonest right answer. An unknown is matched to a tree person only on positive evidence, never because that person is the only one left.
- When two candidates remain and nothing separates them, say so and record a question. Do not choose.
- Rejection is information. A rejected hypothesis stays in the ledger and is not proposed again without new evidence.

### Order of value

Work first where a result unlocks most:

1. Clusters and faces that appear in many photographs.
2. Faces beside several known people.
3. Photographs with text.
4. Faces large and clear enough to compare.
5. Small groups before large ones.

## Working order

| Phase | Action | Rules |
|-------|--------|-------|
| 0 Scope | Load the brief; list the photographs, people and tree families in scope | L3 |
| 1 Hygiene | Parse every Immich name; list duplicates, unknown and doubtful parts; pair fronts and backs; pool copies; set aside false faces | N1 to N9, P5, P6 |
| 2 Text | Transcribe and classify every description and inscription; record names, dates, ages, senders, studios | T1 to T8 |
| 2a Letters | When letters are available: read each; identify writers and recipients; build their timelines of addresses; learn the names in use | M1 to M14, N10 |
| 3 Date and place | Give every photograph a window and, where possible, a place | D rules, L rules |
| 4 Sets | Group sittings, occasions and films; carry windows across each set | P1 to P4 |
| 5 Reference faces | For each known person, note their photographs by date, to give comparisons at the right age | F5 |
| 6 Unknowns beside anchors | For each unknown: eliminate, rank, check the circle, match the family | H, F, C, G rules |
| 7 Clusters and isolated faces | Name clusters first; then isolated faces with good rank and context | F3, F6 |
| 8 Tree links | Match named Immich people to tree people; propose new tree people; propose name corrections | N1 to N11, H1, G5 |
| 9 Questions | For what remains, prepare the questions that would settle most | |
| 10 Review | Present hypotheses; apply the accepted | |

Phases 6 to 10 repeat, because each accepted identity is a new anchor and may tighten a window.

## Strategy by photograph

**No face.** Treat as a document. Decide whether it is a reverse (P6), a postcard, or a caption card. Attach its text to its partner.

**Portrait, one or two faces.** Text decides most of these. Without text: studio and town (T6, L1), date window, elimination, then rank. A dated portrait of a known person is a valuable reference face.

**Small group, three to twelve.** The most productive class. Describe each face (apparent age band, sex, position). Try family composition (G1). Use couples (C2) and parent and child (C3). Each unknown has several known companions, so C1 gives a short list.

**Wedding, a dozen to twenty-five.** Identify the marriage first: window, place, and which marriages in the tree fit. Then the couple, then parents and attendants (G3), then guests by likelihood (G6). Several prints of one wedding form a set; a guest named in one is named in all.

**Letter or postcard.** Read it as a witness with a known voice. Identify writer and recipient first, then date and address, then the people and events mentioned. Look for any photograph it refers to. A picture postcard is worked twice: the picture as a photograph, the message as a letter.

**Large group, more than twenty-five.** Use the caption for date, place and institution. Run ranking only for faces of adequate size, accept only strong matches that pass elimination, and leave the rest. Do not let one large group dominate co-occurrence counts: weight a shared photograph by the inverse of its size.

## Pitfalls

| Pitfall | Guard |
|---------|-------|
| Relatives look alike | F4; separate with age (H2) and C6 |
| A scan date taken for a capture date | Never use Immich dates as evidence; only deduced windows |
| Names reused across generations | G5; always check lifespan and age |
| Maiden and married names treated as two people | N7; reconcile names in phase 1 |
| A short form read as a full name | N4; Ned may be Edward, Edmund or Edwin |
| A person known by a second given name not found | N5; try every given name |
| The marks of the convention compared as if part of the name | N1; parse first |
| A doubtful reading hardening into a fact | Uncertain readings stay marked; the server refuses confidence above Low on them alone |
| A tidy name hiding uncertainty | Keep `?` and `???` until evidence removes them |
| A letter's report taken as first-hand | Record whether the writer saw it or was told |
| An agent's draft transcript trusted as checked | Draft transcripts cap evidence at moderate |
| A later annotation trusted as contemporary | T7; record who wrote it and when |
| A copy print dated by its paper | P8; date the sitting from clothing and the print from format, and keep both |
| A face in a picture on the wall, or a statue | Set aside in phase 1 |
| The same evidence counted twice | Independence rules |
| A date and an identity propping each other up | Dependency check |
| Forcing a match into the tree | "Not in the tree" always stands |
| A resort studio read as a home town | T6 |
| One huge group swamping the network | Weight by inverse group size |

## Open questions

- The tolerances in H2 and the thresholds in the confidence scale are starting values. They should be revisited after the first fifty reviewed hypotheses, using the accept and reject record.
- Whether a weak grouping signal (P3, P4) should ever raise confidence on its own, or only break ties.
