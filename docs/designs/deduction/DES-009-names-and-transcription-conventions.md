# D-DES-009: Names and transcription conventions

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).

## Goals / non-goals

**Goals**

- State the conventions used in Immich names and in transcribed text, so the agent and the server read them the same way.
- Define how a name is parsed, and how a parsed name is matched to people in Immich and in the tree.
- Treat every name as evidence of a given strength, never as an identity.

**Non-goals**

- Enforcing a strict name format in Immich. The convention is loose and stays loose; the tools tolerate it.
- Correcting names automatically. A correction is a hypothesis like any other.

## Design

### Why names need their own rules

A name in Immich was typed by someone looking at a photograph or reading the back of it. It may be:

- **A short form.** `Ned Bamsey` is linked to the tree's Edward Bamsey.
- **Not the first given name.** `Geoffery Bamsey` is Bernard Geoffrey Bamsey; `Matilda Brain` is Caroline Matilda Halliday.
- **A married surname where the tree holds the birth surname.** `Lillian Bamsey` is linked to a tree person recorded under her birth surname. `Matilda Brain` likewise.
- **Misspelt.** `Geoffery`, `Aurthur`, `Micheal`, `Shelia`, `Margret`, `Joesphene` beside `Josephine`. The tree may have its own: the birth surname of `Lillian Bamsey` is entered as "Brian", where the rest of that family is recorded as Brain.
- **Incomplete or doubtful.** `Frank ???`, `Gordon Bamsey ?`, `?oralie ???`.
- **Misread.** Handwriting on the back of a print, read once.

All four linked examples above were confirmed with `find_people` on 2026-11-21. None of them would be found by comparing the Immich name with the tree name as text.

### The convention

As you described it, with the forms found in the library:

| Mark | Meaning | Examples in the library |
|------|---------|-------------------------|
| `???` | An unknown given name or surname. Stands in place of the missing part. | `Edie ???`, `Frank ???`, `Neillie ???` (9 names) |
| `(nee Smith)` | Maiden name. The surname before the bracket is the married name. | `Rose Partridge (nee Warren)`, `Thirza Axford (nee Caunter)` (7 names) |
| `(aka Jim)` | A nickname or other name the person went by. | `Bill French (aka lodger)` (1 name; here a description, not a name) |
| Other brackets, round or square | Doubt about the reading of the text inside. | `William Bamsey (Bill)`, `Margret Michelmore (Steemson)` (2 names; see "Ambiguities") |
| `?` on its own, or in place of a letter | Doubt. After a name: the name is uncertain. Inside a word: a letter could not be read. | `Gordon Bamsey ?`, `?oralie ???` (2 names) |

Of 101 named Immich people, 76 are a plain given name and surname. The other 25 use at least one of these marks, a title, or a single word.

Other forms present, outside the convention:

| Form | Examples | Reading |
|------|----------|---------|
| Title with surname | `Mrs. Fraser`, `Mrs Weymouth`, `Col S.R.A. Hankey` (4) | Given name unknown. "Mrs X" is the wife of a Mr X. |
| A single word | `Powell`, `Humm`, `Merry`, `Ritchie`, `Sarah` (5) | Could be a surname, a given name or a nickname. Unknown which. |
| Irregular spacing or brackets | `Ena Scragg ( nee French)`, `Edna Harvey (nee Brain))`, `Joan Brooks (nee  Foley)` (3) | Typing slips. Parsed as intended. |

### The same marks in transcribed text

Transcriptions of inscriptions, captions, letters and postcards use the same marks, so one rule covers names and running text:

| Mark | Meaning |
|------|---------|
| `[word?]` | An uncertain reading: this is the best guess |
| `[word / other?]` | Two possible readings |
| `[?]` | One word that could not be read |
| `[...]` | A passage that could not be read |
| `?` inside a word | A letter that could not be read, as in `?oralie` |
| `???` | A name known to be there but not known, as in Immich names |

Existing descriptions already follow this loosely: `[Fidge?] & Gwen`, `"Yours Lovingly, Nell (Pell?)"`, `Love (Frolge, Frdge, Holge ?)`.

Anything inside uncertainty marks is a reading, not a fact. It can suggest a search; it cannot support a hypothesis above Low on its own.

### Parsing a name

The server parses a name once and every tool uses the parsed form. Proposed as a pure function in `src/lib/people/` with tests, beside the existing `person-name-format.ts` and `name-similarity-groups.ts`.

```json
{
  "raw": "Ena Scragg ( nee French)",
  "title": null,
  "given": ["Ena"],
  "surname": "Scragg",
  "maidenName": "French",
  "nicknames": [],
  "alternates": [],
  "unknownParts": [],
  "uncertain": { "wholeName": false, "parts": [], "wildcards": [] },
  "issues": ["irregular spacing"],
  "conventional": "Ena Scragg (nee French)"
}
```

| Field | Content |
|-------|---------|
| `given`, `surname` | Words outside brackets, with marks removed. For a single word, both are left empty and the word goes in `alternates`. |
| `maidenName` | From `(nee …)` |
| `nicknames` | From `(aka …)`. A value that is a description rather than a name ("lodger") is kept as `role` instead. |
| `alternates` | The content of a bracket with neither `nee` nor `aka`: kind unknown |
| `unknownParts` | `given`, `surname` or both, where `???` stood |
| `uncertain.wholeName` | A trailing `?` |
| `uncertain.parts` | Parts inside brackets or followed by `?` |
| `uncertain.wildcards` | Words with `?` in place of a letter, as a pattern: `?oralie` matches Coralie |
| `issues` | Typing slips noticed, for the hygiene list |
| `conventional` | The name rewritten cleanly in the convention, for use if a correction is accepted |

More examples:

| Raw | Parsed |
|-----|--------|
| `Edie ???` | given Edie; surname unknown |
| `?oralie ???` | given matches the pattern `?oralie`; surname unknown |
| `Gordon Bamsey ?` | given Gordon; surname Bamsey; whole name uncertain |
| `Bill French (aka lodger)` | given Bill; surname French; role "lodger" |
| `William Bamsey (Bill)` | given William; surname Bamsey; alternate "Bill", which is a known short form of William, so read as a nickname |
| `Margret Michelmore (Steemson)` | given Margret; surname Michelmore; alternate "Steemson", kind unknown |
| `Mrs. Fraser` | title Mrs; surname Fraser; given unknown |
| `Col S.R.A. Hankey` | title Col; initials S R A; surname Hankey |

### Ambiguities to settle with you

The convention is loose, so some names can be read two ways. The parser flags them; the hygiene step lists them for you rather than guessing.

- A bracket without `nee` or `aka`. `(Bill)` after William is plainly a nickname. `(Steemson)` after Michelmore may be a maiden name, a later married name, or a doubtful reading.
- A trailing `?`. It may mean "the spelling is doubtful" or "this may not be him".
- `(aka …)` holding a description. `aka lodger` says who he was to the household, which is useful evidence but is not a name.

### Matching rules

These extend rule T5 in [D-DES-003](./DES-003-deduction-logic.md), which now refers here.

| Rule | Statement | Strength |
|------|-----------|----------|
| N1 Parse first | Compare parsed names, never raw text. The marks are not part of the name. | Required |
| N2 Unknown parts | `???` matches anything and counts for nothing. `Frank ???` is evidence only of a man called Frank. | None for the unknown part |
| N3 Doubt | A part marked uncertain matches loosely and counts one step weaker. A name uncertain as a whole is a lead, not a name. | Lowers by one step |
| N4 Short forms | A short form stands for one or more full names: Ned for Edward; Bill for William; Fred for Frederick or Alfred; Lil for Lilian; Edie for Edith; Nell for Ellen, Helen or Eleanor. Try every full name. | Moderate when one full name fits; weak when several do |
| N5 Any given name | A person may be known by any of their given names, not only the first. The tree records no call names, and 351 tree people have more than one given name. | Moderate |
| N6 Spelling | Compare tolerantly: one or two letters different, letters transposed, or the same sound. Applies to the tree's spelling too. | Moderate when nothing else is as close |
| N7 Women's surnames | The tree holds the birth surname. Immich usually holds the married surname, with the birth surname in `(nee …)` if known. Match a woman on given name with either the tree surname equal to her maiden name, or her husband's surname in the tree equal to her married name. | Strong when both surnames are known and both fit |
| N8 Titles | "Mrs Fraser" is the wife or widow of a Fraser. A rank or office narrows by date and place. | Weak to moderate |
| N9 Single words | A lone word is tried as surname, given name and nickname. | Weak |
| N10 Names in use | The form a family actually used is best learned from signatures and salutations in letters ([D-DES-008](./DES-008-letters-and-postcards.md), rule M8). Once learned for a person, it applies to every caption about them. | Strong for that person |
| N11 A name is not an identity | Given names recur across generations (rule G5). Every name match is followed by the lifespan and age checks. | Always |

**Match grades.** `resolve_name` ([D-DES-006](./DES-006-mcp-tool-specifications.md)) reports how each candidate matched:

| Grade | Meaning |
|-------|---------|
| `exact` | Given name and surname agree as written |
| `form` | Agrees through a short form, another given name, or maiden and married surname |
| `spelling` | Agrees after tolerant comparison |
| `partial` | Only the known part agrees; the other part is `???` or absent |
| `pattern` | Agrees with a wildcard pattern such as `?oralie` |

A match is then evidence of kind `name-match`, with a strength from the grade and from how many other people match as well. One `form` match among the candidates who pass elimination is strong; five `partial` matches are a list to work through.

### Short forms as shared knowledge

Short forms are stored as `name-form` references ([D-DES-005](./DES-005-image-dating-and-analysis-cache.md)), of two sorts:

| Sort | Example | Source |
|------|---------|--------|
| General | Ned: Edward, Edmund, Edwin | Common usage; seeded once |
| Particular | "Fidge" was a specific person in this family | A signature in a letter, a caption, or what a relative says |

A particular form outranks a general one. Finding out who "Fidge" was settles every inscription signed that way.

### Writing names

- **Immich names are corrected only by hypothesis.** Type `name-correction` ([D-DES-004](./DES-004-evidence-and-hypothesis-model.md)): a spelling fix, a `???` filled in, a maiden name added. The new name is written in the convention, using `conventional` from the parser.
- **Doubt is kept until resolved.** A `?` or `???` is removed only when the evidence removes the doubt. A tidy name that hides uncertainty is worse than an untidy one that shows it.
- **Gramps receives structured names.** Given names, surname, and the other forms each go in their own field: the birth surname as the primary name; a married name as an alternate name of type "Married Name"; a nickname in the nickname field; the name used day to day in the call name field. When a woman's birth surname is unknown, her married name is entered and typed as a married name, so it is not mistaken for a birth name. An unknown part is left empty. The marks never go into Gramps.

### A defect this exposes

Curator creates a tree person from an Immich person by splitting the name at the last space (`splitName` in `src/lib/gramps/client.ts`). For `Shelia Bamsey (nee Reed)` this produced a tree person whose given name is `Shelia Bamsey (nee` and whose surname is `Reed)` (Gramps ID I0504). It displays correctly only because the two halves are joined again.

Two other effects of comparing raw text:

- Searching `find_people` for "Ned" returns Ned Bamsey and also all seven names containing `(nee …)`, apparently because "nee" is close to "Ned".
- The same search finds no Edward in the tree other than the one already linked.

The parser should replace `splitName` for creating tree people, and sit in front of name search. The existing tree record needs correcting by hand or by a `name-correction` hypothesis. Both belong in the development plan; nothing has been changed.

## Open questions

- How to read a bracket with neither `nee` nor `aka`: as a nickname, a second surname, or a doubtful reading. Proposed: flag for you each time, with a suggestion.
- Whether a trailing `?` means the spelling or the identity is in doubt. Proposed: treat as identity in doubt, the more cautious reading.
- Whether you want Immich names tidied into the convention as they are confirmed, or left as typed. Proposed: tidy on confirmation only, one hypothesis per name.
- Whether to record call names in Gramps for people known by a second given name. Proposed: yes, when a link is accepted.
