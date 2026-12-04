# D-DES-009: Names and transcription conventions

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).  
**Status:** Draft

The person-name grammar below is the catalogue convention. The wrench ([DES-012](../DES-012-person-name-convention.md)) and a compliance pass both apply it. Matching still reads a name that has not been amended yet. Transcription keeps its own marks.

## Goals

- Name each part of a person once, so a given name, a middle name, a surname, a birth surname, a former surname, and a nickname cannot be confused.
- Cover the name patterns used in this library, and the obvious gaps in that set.
- Parse every name into those parts, and match on the parts.
- Classify each current Immich name so a pass can rewrite the ones whose meaning is already fixed, and list the ones that need a decision.
- Keep transcription doubt in square brackets, separate from the person-name marks.

## Non-goals

- Guessing a slot the marks do not determine. A single word, or a bracket with no marker, is not rewritten.
- Deleting `?` or `???` to make a name look finished. Those stay until evidence removes them.
- Correcting spelling. `Geoffery` is not rewritten to `Geoffrey`. That remains a `name-correction` hypothesis.
- Holding a transcript to the person-name grammar. Square brackets stay the transcription convention.
- Changing Gramps records in the compliance pass. The pass rewrites Immich display names only.

## Why a stored name is not the tree name

A name in Immich was typed by someone looking at a photograph or reading the back of it. It may be a short form (`Ned Bamsey` for Edward), a call name that is not the first given name (`Geoffery Bamsey` for Bernard Geoffrey), a married surname against a tree birth surname (`Lillian Bamsey`, `Matilda Brain`), a misspelling, or an incomplete reading (`Frank ???`, `Gordon Bamsey ?`, `?oralie ???`). Linked examples were confirmed with `find_people` on 2026-11-21. None of them match the tree name as text. The catalogue form records what is known. It does not silently become the registered name.

## Terms

| Term | Meaning | Canonical place |
|------|---------|-----------------|
| Given name | The principal personal name. When birth order is known, this is the first name registered at birth. The wrench and the pass do not reorder names to put a call name first. | First personal-name word |
| Middle name | A later personal name, written in full | Between the given name and the surname |
| Middle initial | A middle name known only as one letter | Same slot, written `A.` |
| Surname | The family name in use on this record. After a marriage this is usually the married surname. It is not always a married surname: a man who never changed name, or a birth surname used on its own, is still the surname. | Last name word of the main name |
| Birth surname | The family name at birth. This is the word *née* / *né* ("born"). Older notes call it the maiden name; that word means this, and only for a woman. | `(nee Warren)` |
| Former surname | A married surname no longer in use | `(formerly Jones)` |
| Nickname | A short form, or another name the person went by | `(aka Jim)` or `(aka Jim Smith)` |
| Unknown part | A given name, one middle name, or the surname is not known | One `???` in that slot |
| Title | A courtesy title or rank. Not a personal name. | Before the given name |
| Suffix | A generational marker. Not a surname. | After the surname |
| Doubt | The identification as a whole is uncertain | A final ` ?` |
| Unread letter | One letter in a word could not be read | `?` inside the word, as in `?oralie` |

`Rose Partridge (nee Warren)` is Warren at birth and Partridge on this record. The surname before `(nee …)` is the surname in use. The name after `nee` is the birth surname. That is the genealogical reading, the reading already in the library, and the reading `grampsPersonFromImmichName` stores.

## Canonical person name

Spaces separate tokens. Empty slots are omitted.

```text
[title] given-slot middle-slot... surname-slot [suffix]
        [(nee birth-surname)] [(formerly former-surname)] [(aka nickname)]... [?]
```

| Slot | Allowed |
|------|---------|
| title | `Mr.` `Mrs.` `Miss` `Ms.` `Dr.` `Rev.` `Col.` `Sir` `Lady` `Capt.` `Lt.` `Sgt.` |
| given-slot | a name word, one or more initials, or `???` |
| middle-slot | a name word, initials, or one `???` |
| surname-slot | a surname, or `???` |
| suffix | `Jr.` `Sr.` `II` `III` `IV` `V` |
| birth surname | one surname |
| former surname | one surname |
| nickname | one or more name words. A household role is not a nickname. |

A **name word** is letters, with an apostrophe or a hyphen inside it (`O'Brien`, `Anne-Marie`). A **surname** is a name word, optionally preceded by one prefix from `de`, `van`, `von`, `da`, `di`, `del`, `la`, `le`, `du`, `St.`. `Smith-Jones` is one surname. A second family name that is not hyphenated and not one of those prefixes is not part of the surname: the birth surname goes in `(nee …)`, a previous married surname in `(formerly …)`.

An **initial** is one letter and a period. `S. R. A.` is three initials. `Jo`, `Ed`, and `Al` are name words, not initials.

The markers are the lowercase words `nee`, `formerly`, and `aka`, each in its own round brackets. One birth surname, one former surname, any number of nicknames, in that order. `née`, `né`, and `a.k.a.` are typing variants of `nee` and `aka`, not stored forms.

### Where `???` sits

`???` appears at most once. The slot it occupies is the unknown part.

| Form | Meaning |
|------|---------|
| `??? Bamsey` | Given name unknown |
| `??? Geoffrey Bamsey` | Given name unknown; a later personal name is known |
| `J. R. Bamsey` | Given name known only as initials |
| `John A. B. Bamsey` | Given name, middle initials, surname |
| `John William Henry Bamsey` | Given name, then each middle name, then surname |
| `John ??? Bamsey` | Middle name unknown |
| `Edie ???` | Surname unknown |
| `John William ???` | Surname unknown; middle names known |
| `Mrs. Fraser` | Title and surname. Given name unknown. No `???` is added. |
| `Mrs. Edie ???` | Title, given name, surname unknown |
| `John Smith Jr.` | Given name, surname, suffix |
| `Rose Partridge (nee Warren)` | Surname in use, birth surname |
| `Rose Jones (nee Warren) (formerly Smith)` | Surname in use, birth surname, previous married surname |
| `William Bamsey (aka Bill)` | Nickname |
| `William Bamsey (aka Bill) (aka Billy)` | More than one nickname |
| `Gordon Bamsey ?` | The identification is in doubt |
| `?oralie ???` | Unread first letter; surname unknown |

`???` alone, or two `???` tokens, is not a name. Leave the Immich name empty.

A title does not stand in for `???`, and `???` is not inserted under a title. `Mrs. Fraser` means the wife or widow of a Fraser whose given name is unknown. `Miss Fraser` is the same shape for an unmarried woman. A rank such as `Col.` narrows by date and place; it is not a given name.

Two or more name words, with no marker, are read by position: the first is the given name, the last is the surname, and any words between are middle names. `Mary Ann` is a given name and a surname. A person known only by two given names is written `Mary Ann ???`. The pass does not try to detect which reading was intended.

When only a call name is known, that call name is the given name (`Geoffery Bamsey`). When the registered given name is also known, it stays first and the call name is `(aka …)`.

### What a compliant name does not contain

- A round bracket without `nee`, `formerly`, or `aka`.
- Square brackets. Those are transcription marks. The one exception is a single unread letter written `[?]`, which is the same as `?` inside a word.
- A nickname that is a role: lodger, neighbour, neighbor, friend, nurse, maid, nanny, cook, tenant, visitor.
- A birth surname or former surname that contains a given name. `(nee Warren)` is a surname. `(nee Mary Warren)` is not decided by the grammar.
- A comma. Index order (`Bamsey, John`) is a typing variant, not a stored form.
- More than one `???`.

## Transcription marks

Inscriptions, captions, letters, and postcards use square brackets. A person display name does not.

| Mark | Meaning |
|------|---------|
| `[word?]` | An uncertain reading: this is the best guess |
| `[word / other?]` | Two possible readings |
| `[?]` | One word, or one letter, that could not be read |
| `[...]` | A passage that could not be read |
| `?` inside a word | A letter that could not be read |
| `???` | A name that is present and not known, as in a catalogue name |

Existing descriptions already follow this loosely: `[Fidge?] & Gwen`, `"Yours Lovingly, Nell (Pell?)"`, `Love (Frolge, Frdge, Holge ?)`. Anything inside these marks is a reading, not a fact. It can suggest a search. It cannot support a hypothesis above Low on its own. Copying a name out of a transcript onto a person applies the person-name grammar from that moment.

## Parsed form

`parsePersonName` in `src/lib/people/parse-person-name.ts` is the reader. `classifyPersonNameCompliance` in `src/lib/people/person-name-compliance.ts` applies the compliance classes. The wrench ([DES-012](../DES-012-person-name-convention.md)) calls that classifier.

```json
{
  "raw": "Ena Scragg ( nee French)",
  "title": null,
  "given": ["Ena"],
  "middle": [],
  "surname": "Scragg",
  "birthSurname": "French",
  "formerSurname": null,
  "nicknames": [],
  "unknownParts": [],
  "uncertain": { "wholeName": false, "wildcards": [] },
  "issues": ["irregular spacing"],
  "conventional": "Ena Scragg (nee French)"
}
```

| Field | Content |
|-------|---------|
| `given` | The principal given name, or initials in the given-name slot. Empty when that slot is `???` or the name is a title plus surname. |
| `middle` | Later personal names and middle initials, each initial as its own `A.` |
| `surname` | Surname in use, without a prefix split off. Null when the slot is `???`. |
| `birthSurname` | The surname inside `(nee …)`. |
| `formerSurname` | The surname inside `(formerly …)`. |
| `nicknames` | Each `(aka …)`, in order. |
| `unknownParts` | `given`, `middle`, or `surname`, for the one `???`. |
| `uncertain.wholeName` | A trailing `?`. This is doubt about the identification, not about the spelling. |
| `uncertain.wildcards` | Words with an unread letter, as a pattern: `?oralie` matches Coralie. |
| `issues` | What keeps the string out of canonical form. See the classes below. |
| `conventional` | The canonical string. Null when the class is `decide`. |

A title is stored as the word (`Mrs`, `Col`). The canonical string puts the period back on the abbreviations. `Miss`, `Sir`, and `Lady` take no period.

## Compliance classes

Every current display name falls in one class. The class is a pure function of the string. The wrench and the bulk pass call the same function.

| Class | Meaning | Write? |
|-------|---------|--------|
| `compliant` | Already the canonical string | No |
| `format` | The parts are determined. Only punctuation, case, spacing, marker spelling, or marker order differs. | Yes, write `conventional` |
| `decide` | Two readings are possible, or a required part is missing. | No. Report the message. |

Format never changes which letters are present, except raising or lowering case under the rule below, and except inserting the marker `aka` when a bare bracket is a known short form of the given name.

**Case.** A name word that already mixes upper and lower case is kept (`McDonald`, `MacKay`). A word that is all lower or all upper is title-cased on each side of a hyphen or apostrophe (`o'brien` → `O'Brien`). The pass does not invent the capital in `Mc` or `Mac`. `???` stays `???`. Marker words stay lowercase. A surname prefix in the prefix list is lowercase, except `St.`. Suffixes `II` `III` `IV` `V` stay upper. `Jr.` and `Sr.` take that spelling.

### Format: rewrite

| As stored | Canonical |
|-----------|-----------|
| `Ena Scragg ( nee French)`, `Joan Brooks (nee  Foley)`, `Edna Harvey (nee Brain))` | `Ena Scragg (nee French)`, and the same cleanup for the others |
| `née`, `né`, `NEE`, `a.k.a.`, `aka.` | `nee`, `aka` |
| `Bamsey, John William`, when the part before the comma is one surname | `John William Bamsey` |
| `john a.b. bamsey` | `John A. B. Bamsey` |
| `Col S.R.A. Hankey` | `Col. S. R. A. Hankey` |
| `Mrs Weymouth` | `Mrs. Weymouth` |
| `john smith iii`, `john smith jr` | `John Smith III`, `John Smith Jr.` |
| `William Bamsey (Bill)` | `William Bamsey (aka Bill)`, because Bill is a short form of William |
| `(aka Jim) (nee Warren)` | `(nee Warren) (aka Jim)` |
| `[?]oralie ???` | `?oralie ???` |

### Decide: do not rewrite

| Problem | Message |
|---------|---------|
| A single word (`Powell`, `Sarah`) | Say which part this is: `Sarah ???` or `??? Powell`. |
| `???` only, or more than one `???` | Use one `???`, in the slot that is unknown, or leave the person unnamed. |
| A bare bracket that is not a short form of the given name, such as `(Steemson)` | Mark it `(aka Steemson)`, `(nee Steemson)`, or `(formerly Steemson)`. |
| `(aka lodger)` or another role | A nickname is a name. Take the description out of the name. |
| `(nee Mary Warren)` or a former surname with more than the surname | `(nee …)` and `(formerly …)` hold a surname, not a full name. |
| Two `(nee …)` or two `(formerly …)`, or an empty marker | Keep one birth surname and one former surname, each a real name. |
| Square brackets other than one unread letter | Square brackets belong in a transcript, not a person name. |
| A comma whose first part is not a single surname | Write the given name first, then the surname. |
| Any other token | This name does not match the catalogue form. |

If a string has both a format fix and a decide problem, the class is `decide`. Nothing is written.

### What the pass does to the names surveyed on 2026-11-21

Counts are from [D-DES-002](./DES-002-data-sources-and-findings.md). Re-read the library before running the pass; the counts will have moved.

| Surveyed form | Class | Result |
|---------------|-------|--------|
| Plain given name and surname (76), including short forms and misspellings | `compliant`, or `format` when only case or spacing differs | Spelling is left alone |
| `Edie ???`, `Frank ???`, `Neillie ???` (9) | `compliant` | Unknown surname, kept |
| `Rose Partridge (nee Warren)` and the other clean `(nee …)` names | `compliant` | Birth surname, kept |
| `Ena Scragg ( nee French)`, `Edna Harvey (nee Brain))`, `Joan Brooks (nee  Foley)` | `format` | Spacing and the extra bracket removed |
| `William Bamsey (Bill)` | `format` | `(aka Bill)` |
| `Margret Michelmore (Steemson)` | `decide` | Curator chooses `aka`, `nee`, or `formerly` |
| `Bill French (aka lodger)` | `decide` | `lodger` is a role |
| `Gordon Bamsey ?`, `?oralie ???` | `compliant` | Doubt and the unread letter stay |
| `Mrs. Fraser` | `compliant` | Title and surname |
| `Mrs Weymouth` | `format` | `Mrs. Weymouth` |
| `Col S.R.A. Hankey` | `format` | `Col. S. R. A. Hankey` |
| `Powell`, `Humm`, `Merry`, `Ritchie`, `Sarah` | `decide` | Curator chooses the slot |

The pass updates each `format` name in Immich and reports each `decide` name with its message. It does not merge people, fill a `???`, or add a `(nee …)` that was not typed.

## Matching rules

These extend rule T5 in [D-DES-003](./DES-003-deduction-logic.md). They apply to a parsed name whether or not the display string has been brought into compliance.

| Rule | Statement | Strength |
|------|-----------|----------|
| N1 Parse first | Compare parsed names, never raw text. The marks are not part of the name. | Required |
| N2 Unknown parts | `???` matches anything and counts for nothing. `Frank ???` is evidence only of a person called Frank. An unknown middle name counts for nothing. | None for the unknown part |
| N3 Doubt | A trailing `?` makes the whole name a lead. An unread letter matches as a pattern and counts one step weaker. | Lowers by one step |
| N4 Short forms | A short form stands for one or more full names: Ned for Edward; Bill for William; Fred for Frederick or Alfred; Lil for Lilian; Edie for Edith; Nell for Ellen, Helen or Eleanor. Try every full name. | Moderate when one full name fits; weak when several do |
| N5 Any given name | A person may be known by any of their given names, not only the first. The tree records no call names, and 351 tree people have more than one given name. | Moderate |
| N6 Spelling | Compare tolerantly: one or two letters different, letters transposed, or the same sound. Applies to the tree's spelling too. | Moderate when nothing else is as close |
| N7 Surnames after marriage | The tree holds the birth surname. Immich usually holds the surname in use, with the birth surname in `(nee …)` when it is known. Match the given name with the tree surname equal to the birth surname, or with a spouse's surname in the tree equal to the surname in use. A `(formerly …)` is a further surname in use at an earlier date. | Strong when the birth surname and the surname in use are both known and both fit |
| N8 Titles | `Mrs. Fraser` is the wife or widow of a Fraser. A rank or office narrows by date and place. | Weak to moderate |
| N9 Single words | Until a decide-class name is amended, a lone word is tried as surname, given name, and nickname. | Weak |
| N10 Names in use | The form a family actually used is best learned from signatures and salutations in letters ([D-DES-008](./DES-008-letters-and-postcards.md), rule M8). Once learned for a person, it applies to every caption about them. | Strong for that person |
| N11 A name is not an identity | Given names recur across generations (rule G5). Every name match is followed by the lifespan and age checks. | Always |

**Match grades.** `resolve_name` ([D-DES-006](./DES-006-mcp-tool-specifications.md)) reports how each candidate matched:

| Grade | Meaning |
|-------|---------|
| `exact` | Given name and surname agree as written |
| `form` | Agrees through a short form, another given name, or birth surname and surname in use |
| `spelling` | Agrees after tolerant comparison |
| `partial` | Only the known part agrees; the other part is `???` or absent |
| `pattern` | Agrees with an unread-letter pattern such as `?oralie` |

A match is evidence of kind `name-match`. One `form` match among the candidates who pass elimination is strong. Five `partial` matches are a list to work through.

## Short forms

Short forms are stored as `name-form` references ([D-DES-005](./DES-005-image-dating-and-analysis-cache.md)).

| Sort | Example | Source |
|------|---------|--------|
| General | Ned: Edward, Edmund, Edwin | Common usage; seeded once |
| Particular | "Fidge" was a specific person in this family | A signature, a caption, or what a relative says |

A particular form outranks a general one. The general list is `SHORT_FORMS` in `parse-person-name.ts`. The format rule that rewrites `(Bill)` after William uses that list and nothing else.

## Writing names

- **Format-class changes are a compliance rewrite**, not a hypothesis. The curator runs the pass, or presses the wrench. The stored result is `conventional`.
- **A change of meaning is a hypothesis.** Type `name-correction` ([D-DES-004](./DES-004-evidence-and-hypothesis-model.md)): a spelling fix, a `???` filled in, a birth surname or nickname added, a decide-class bracket resolved. The new name is written in the canonical form.
- **Doubt is kept until resolved.** A `?` or `???` is removed only when the evidence removes the doubt.
- **Gramps receives structured names.** Given name and middle names go in the given-name field, in that order. The birth surname is the primary surname. The surname in use, when it differs, is an alternate name of type Married Name. A former surname is a second Married Name. A one-word nickname goes in the nickname field. A multi-word `(aka …)` is an alternate name of type Also Known As. The name used day to day, when it is not the first given name, goes in the call-name field once a link is accepted. An unknown part is left empty. The marks never go into Gramps. A name that still contains `?` or `???` is not sent (`UncertainPersonNameError`).
- **`nee` does not by itself set sex.** The current Gramps helper marks the person female when it sees `(nee …)`, because every such name in this library is a woman. The grammar allows `nee` for a man who changed surname. Sex stays a separate fact.

## A defect this exposes

Curator creates a tree person from an Immich person by splitting the name at the last space (`splitName` in `src/lib/gramps/client.ts`). For `Shelia Bamsey (nee Reed)` this produced a tree person whose given name is `Shelia Bamsey (nee` and whose surname is `Reed)` (Gramps ID I0504). It displays correctly only because the two halves are joined again.

Two other effects of comparing raw text:

- Searching `find_people` for "Ned" returns Ned Bamsey and also all seven names containing `(nee …)`, apparently because "nee" is close to "Ned".
- The same search finds no Edward in the tree other than the one already linked.

Creating a tree person uses the parsed fields, not `splitName`. Name search uses the parsed fields. The existing tree record needs correcting by hand or by a `name-correction` hypothesis.

## Settled

- `(nee …)` is the birth surname. The surname in front of it is the surname in use.
- A bare `(Bill)` after William is a nickname and is rewritten. Any other bare bracket is left for the curator, with `aka`, `nee`, and `formerly` as the three choices.
- A trailing `?` means the identification is in doubt. An unread letter is `?` inside the word. Spelling repair is a hypothesis, not a mark.
- `Mrs. Fraser` is not rewritten to `Mrs. ??? Fraser`.
- One former surname is enough. A third married surname is a tree fact.
- The compliance pass may rewrite every format-class name. Decide-class names wait.
