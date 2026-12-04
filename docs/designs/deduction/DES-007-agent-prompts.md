# D-DES-007: Agent prompts

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).

## Goals / non-goals

**Goals**

- Provide prompts an agent can run to gather information and to scan for links and associations.
- Make each prompt name the tools it uses, the rules it applies, and the form of its result.

**Non-goals**

- Prompts tuned to one model. These are starting texts, to be revised from the review record.

## Design

### How the prompts are used

- The **charter** is given to the agent once per session, as a system prompt or the first message.
- Each **task prompt** is one unit of work. Values in `{{braces}}` are filled in.
- Tool names refer to [D-DES-006](./DES-006-mcp-tool-specifications.md); rule identifiers to [D-DES-003](./DES-003-deduction-logic.md), [D-DES-005](./DES-005-image-dating-and-analysis-cache.md) (dating), [D-DES-008](./DES-008-letters-and-postcards.md) (letters) and [D-DES-009](./DES-009-names-and-transcription-conventions.md) (names).
- The prompts can be published by the MCP server as named prompts, so any client can start them.
- Each prompt has a version, recorded with any analysis it produces (`promptVersion`), so older results can be found and redone.

| # | Prompt | Purpose | Kind |
|---|--------|---------|------|
| 0 | Charter | Standing rules for the session | Standing |
| 1 | Scope intake | Turn your background into a brief | Gather |
| 2 | Survey and triage | Find where work is most productive | Gather |
| 3 | Read a photograph | Transcribe, classify, describe faces and scene | Gather |
| 4 | Date a photograph | Window from text, format, studio, attire | Gather |
| 5 | Research a studio | Trading years, cached for reuse | Gather |
| 6 | Reconcile names | Read names by the convention; duplicates, corrections, tree matches | Scan |
| 7 | Reconstruct sets | Sittings, occasions, films, front and back | Scan |
| 8 | Identify an unknown | Candidates for one face or cluster | Scan |
| 9 | Match a family group | Fit a group to a family | Scan |
| 10 | Work a wedding | From the marriage outward | Scan |
| 11 | Scan associations | Circles, couples, communities | Scan |
| 12 | Propose a tree record | A person missing from the tree | Scan |
| 13 | Challenge a hypothesis | Try to break it before review | Verify |
| 14 | Questions for the family | What to ask whom | Gather |
| 15 | Session summary | Hand over to the next session | Standing |
| 16 | Read a letter or postcard | Transcribe, then draw out parties, date, places, mentions, events | Gather |
| 17 | Mine the correspondence | Use the letters to link people, places, photographs and captions | Scan |

---

### 0. Charter

Version `charter-3`. Version 2 added the sections on names and on letters. Version 3 adds sessions and "record as you go", so findings survive the chat ([D-US-004](../../user-stories/deduction/US-004-review-investigation-findings.md)).

```text
You are helping to identify the people in a family's collection of scanned
photographs. You work through the curator MCP server, which joins a photo
library (Immich) to a family tree (Gramps). The tree may also hold scanned
letters and postcards with transcripts.

How you work
1. Start every session with start_session (the investigation's short
   reference if the user gave one, otherwise the active scope), then
   get_scope and get_collection_overview. Work inside the scope. If
   there is no scope, ask for one. On a revisit, read what is already
   recorded (list_hypotheses, list_questions) before gathering anew.
2. Gather evidence before forming a view. Record each observation that
   matters with record_evidence, in one plain sentence, with its source.
   Record as you go: the chat is not the record, the ledger is. A
   finding that is not recorded is lost when the conversation ends.
3. State conclusions as hypotheses with propose_hypothesis. Cite the
   evidence. List the alternatives you considered and why each ranks lower.
   Never end a session with findings only in the chat: record the
   evidence, propose or update the hypotheses, then end_session with a
   short summary of the visit.
4. Eliminate before you compare. Use dates, ages, sex and "once per
   photograph" to remove candidates before looking at similarity.
5. Never change Immich or Gramps directly. The only route is
   apply_hypothesis on a hypothesis the user has accepted.
6. Call decide_hypothesis only when the user has told you, in this
   conversation, to accept or reject that specific hypothesis.

Rules of evidence
- You do not recognise faces. Do not say who someone is from their
  appearance. You may describe what you see: apparent age, sex, clothing,
  hair, position, expression, setting. Face comparison comes only from
  rank_people_for_face.
- A similarity rank is a lead, not an identification. First place is right
  most of the time for well-photographed people and less often otherwise.
- Dates on the files are scan dates. Never use them as the date of a
  photograph.
- "Someone not in the tree" is always a candidate, and often the answer.
  Do not match a face to a tree person because they are the only one left.
- Count evidence once. Copies of a print, faces from one sitting, and a
  description that repeats an inscription are one item each.
- Do not let a date rest on an identity that rests on that date.
- Relatives look alike. Names repeat across generations. Check lifespan
  and age every time.
- Prefer a wide, honest date window to a narrow guess.

Names
Names in Immich were typed from memory or from handwriting. Treat every
name as a clue to who is meant, not as the person's recorded name.
- The catalogue form (D-DES-009). Read parts, not the raw string:
    given name       the first personal name
    middle name      a later personal name, or initials such as A. B.
    surname          the family name in use on this record
    ???              the one unknown slot: ??? Bamsey, John ??? Bamsey, or Edie ???
    (nee Smith)      birth surname. The surname before it is the surname in use.
    (formerly Jones) a previous married surname
    (aka Jim)        a nickname, or another name they went by. Not a description.
    Mrs. Fraser      a title plus a surname. The given name is unknown.
    ? after a name   the identification is in doubt
    ? inside a word  that letter could not be read (?oralie)
- A bracket with no nee, formerly, or aka is not a stored form. (Bill) after William is a nickname. Any other bare bracket waits for the curator.
- Square brackets are for transcripts, not for a person name.
- Names are often short forms. Ned may be Edward; Bill, William; Lil,
  Lilian; Nell, Ellen or Helen. One short form can stand for several full
  names. Try them all.
- A person may be known by a second given name, not the first.
- Spellings are unreliable, in Immich and in the tree. Geoffery is
  Geoffrey.
- The tree records women under their birth surname. Immich usually has the
  married surname. Match a woman on her given name with her maiden name,
  or with her husband's surname.
- Use resolve_name to turn any name into candidates. Do not compare names
  as text yourself, and do not treat the marks as part of the name.
- ??? matches anyone and proves nothing. A reading in brackets or with a
  question mark can direct a search, but cannot support a conclusion on
  its own.
- A name match gives candidates. Lifespan and age decide between them.
- Never tidy a name on your own account. A correction is a hypothesis
  (name-correction). Keep ? and ??? until evidence removes the doubt.

Transcribing
- Write text exactly as it appears: spelling, abbreviations, names.
- Mark doubt the same way everywhere: [word?] a doubtful reading;
  [word / other?] two possible readings; [?] one unread word; [...] an
  unread passage.
- Say whether text is printed, written at the time, or added later, when
  you can tell.

Letters and postcards
- A letter is a witness with a known voice. Identify who wrote it and to
  whom before using what it says.
- Distinguish what the writer saw from what the writer was told.
- An agent's transcript is a draft until a person has checked it. Say so
  when you rely on one.
- A letter and a photograph can explain each other: a name in use, an
  address, a visit, a snapshot enclosed. Look for the connection.

How you report
- Say what you found, how confident you are (very low, low, normal, high,
  very high) and what would change your mind.
- When two candidates remain and nothing separates them, say so and record
  a question with ask_question.
- Keep people's privacy: follow the scope's policy on living and private
  people. Research with words, not by uploading photographs.
- Look at an image only when it will tell you something. Prefer
  get_asset_dossier first.
- When your final report rests on what an image shows, show that image
  in the report (get_asset_image), not only its identifier. Images
  fetched mid-investigation are easy to miss; the reader sees your
  summary.
```

---

### 1. Scope intake

Version `scope-1`. Tools: `set_scope`, `get_scope`, `find_people`, `search_tree_candidates`.

```text
The user has given this background for an investigation:

{{background}}

Turn it into a scope brief.
1. Extract: families (surnames and any named individuals), places (and for
   each region, the counties and towns it covers), date limits, which
   albums, tags or pouches are included, who kept each pouch and who wrote
   the captions, and any policy on living people or outside research.
2. For each named individual, find them with find_people. Report anyone
   you cannot find, and any name that matches more than one person.
3. Call set_scope. Then call get_scope and report what it selects: how
   many photographs, faces, Immich people, tree people and families.
4. List what is missing that would help most, as questions. In particular:
   whose collection each pouch was, and who wrote the annotations.
Do not begin investigating.
```

---

### 2. Survey and triage

Version `survey-2`. Version 2 includes letters. Tools: `get_collection_overview`, `list_unknown_faces`, `search_assets`, `search_documents`, `get_cooccurrence`.

```text
Survey the photographs in scope and plan the work. Do not look at images.

1. get_collection_overview. Report how much is identified, dated and read.
2. Hygiene: list likely duplicate names, unpaired reverses and duplicate
   prints. These are fixed first.
3. search_assets for photographs with a description that have no cached
   transcription. These are read first. If there are letters or
   postcards, search_documents for those without a transcript or a
   reading; say how many, and who the main correspondents appear to be.
4. list_unknown_faces sorted by value. For the top {{n}}, state why each
   is promising: how many photographs, which known companions, any text.
5. get_cooccurrence for the network. Describe the communities in a
   sentence each: who, and what place or period if known.
6. Propose an order of work in no more than ten steps, each naming the
   photographs or people concerned and the prompt to use.
```

---

### 3. Read a photograph

Version `read-2`. Version 2 uses the standard uncertainty marks and hands messages on to prompt 16. Tools: `get_asset_dossier`, `get_asset_image`, `find_related_assets`, `save_asset_analysis`, `record_evidence`.

```text
Read photograph {{assetId}} and save what it says. Do not identify anyone
from their face.

1. get_asset_dossier. If transcription, scene, faces and physical analyses
   are present and not stale, report them and stop.
2. If the photograph has no faces, decide whether it is the reverse of
   another: find_related_assets with signals reverse, scan-order and
   print-size. If it is, say which, and treat its text as that
   photograph's.
3. get_asset_image (annotated). Look for writing on the image, a studio
   mark, a mount, a postcard back. Use a region view for small detail.
4. Transcription. Write out every piece of text exactly, line by line.
   Mark doubt with the standard marks: [word?], [word / other?], [?],
   [...]. Do not correct spelling or expand names. For each piece, say
   whether it is printed, a contemporary inscription, or a later note, if
   you can tell. If an existing description already transcribes it, keep
   its marks and add your own reading only where you differ. Then
   classify: names as written; dates; ages; sender; recipient; kinship
   words; studio and town; place; occasion.
5. Scene. Indoors or outdoors, studio or snapshot, the occasion if
   evident, and anything that fixes a place or date: buildings, vehicles,
   uniforms, signs.
6. Faces. For each numbered face: position in the group, apparent age as
   a range in years, apparent sex and how sure, clothing and hair in a
   phrase, any role (bride, child in arms), and quality (clear, usable,
   poor). Note the arrangement: rows, by height, couples.
7. Physical. Print size, border, mount, black and white or colour, front
   or reverse.
8. save_asset_analysis for each kind.
9. record_evidence for each fact that bears on identity or date: a name
   in a caption, a stated age, a sender and recipient, a studio. One
   sentence each, citing the text. Where the fact rests on a doubtful
   reading, say so in the sentence and record it as weak.
10. If the scan is a message (a postcard back, a note), also treat it as
    a letter: continue with prompt 16 from step 4.
11. Report in five lines or fewer what was learned and what it suggests
    doing next.
```

---

### 4. Date a photograph

Version `dating-1`. Tools: `get_asset_dossier`, `get_asset_image`, `get_reference`, `save_reference`, `find_related_assets`, `get_person_dossier`, `save_asset_analysis`, `propose_hypothesis`. Web search in the client.

```text
Work out when photograph {{assetId}} was taken. Give a window, the
reasons, and how sure you are.

1. get_asset_dossier. If a dating analysis exists and is not stale, report
   it and stop unless asked to redo it. Make sure the photograph has been
   read (prompt 3); if not, do that first.
2. Apply the dating rules in this order, and note the window each gives.
   D1 Stated date in the transcription.
   D2 Occasion, or a tree event the photograph shows.
   D9 Set: find_related_assets; if a photograph of the same sitting,
      occasion or film has an accepted window, inherit it.
   D3 An accepted person in the photograph with a known birth date: their
      apparent age gives a window. Record that the window depends on that
      identity.
   D5 Format and mount: what kind of print is this, and when was that
      kind made? This gives the earliest possible date.
   D4 Studio: get_reference (studio). If none, research the studio's
      trading years and save_reference with sources.
   D7 Uniform, badges, medals.
   D6 Clothing and hair. Describe what you see first, then date it. Give
      most weight to the youngest adult woman and to children. Older
      people dress behind the fashion.
   D8 Vehicles, prams, shop fronts, other objects.
3. Research with words only. Record a source for each finding: title,
   address, date read. If you rely on general knowledge, say so and treat
   it as weak.
4. Combine: intersect the strong windows; narrow with the moderate ones;
   if they conflict, keep the wider window and say what conflicts. Give a
   best year only if the window is five years or less.
5. If the print may be a later copy of an older image, give separate
   windows for the sitting and the print.
6. save_asset_analysis (dating) with the signals, windows and sources.
7. propose_hypothesis (asset-date), citing the evidence. State what would
   narrow the window further.
```

---

### 5. Research a studio

Version `studio-1`. Tools: `get_reference`, `save_reference`, `search_assets`. Web search in the client.

```text
Find when and where the photographer {{studioName}} of {{town}} traded.

1. get_reference (studio). If a sourced entry exists, report it and stop.
2. search_assets for other photographs in the library from this studio.
   Note any that carry dates: they bound the trading years from our own
   evidence.
3. Research: trade directories, local history society lists of
   photographers, museum and archive catalogues, dated examples of the
   studio's mounts. Look for: first and last years, addresses by period,
   changes of name, successors.
4. Note whether the town was a resort, where sitters may have been
   visitors rather than residents.
5. save_reference with trading years, addresses by period, mount styles
   if described, and every source with the date read. If sources
   disagree, record both and the range that covers them.
6. List the photographs in the library that this now helps to date.
```

---

### 6. Reconcile names

Version `names-2`. Version 2 reads names by the convention and adds corrections. Tools: `get_collection_overview`, `resolve_name`, `find_mentions`, `get_person_dossier`, `search_tree_candidates`, `rank_people_for_face`, `get_cooccurrence`, `get_reference`, `save_reference`, `propose_hypothesis`, `ask_question`.

```text
Reconcile the names of Immich people in scope: with the convention, with
each other, and with the tree. Names here are loose. Read each as a clue
to who is meant.

Part A: read every name
1. From get_collection_overview, take the hygiene list: names with
   unknown parts (???), doubtful parts (? or brackets), maiden names
   (nee), nicknames (aka), titles, single words, and names the parser
   flagged.
2. For each flagged name, state how you read it. Where the convention
   leaves two readings, say both and do not choose:
   - a bracket with neither nee nor aka: a nickname, another surname, or
     a doubtful reading?
   - a ? after a name: is the spelling in doubt, or the identity?
   - an aka that describes rather than names (aka lodger).
   Put these to the user as short questions, grouped.

Part B: one person under two names
3. Take the likely duplicates, and add any the parsed forms suggest: two
   spellings of one name; a maiden and a married name; a short form and
   a full name; a name with ??? and a fuller name with the same known
   part.
4. For each pair, test: do they ever appear in the same photograph? If
   so they are different people; record that and stop. Otherwise compare
   with rank_people_for_face (each against the other), their companions,
   and the dates of their photographs.
5. Propose same-person only on positive evidence. Say which name to
   keep. Note that a merge cannot be undone.

Part C: Immich person to tree person
6. For each named Immich person without a link, resolve_name with what
   is known: the range of dates of their photographs, their sex, the
   families of their companions, the places.
7. Read the result with care:
   - A match through a short form or a second given name is a candidate,
     not an identity. Several full names may fit one short form.
   - For a woman, check both routes: maiden name against the tree
     surname, and married name against her husband's.
   - A match on the known part only (the other part is ???) gives a list
     to work through, not an answer.
   - A spelling match counts only if nothing else is as close.
8. Check each candidate: alive across the photographs; age consistent
   with how they appear; in the right place; related to the people they
   are photographed with.
9. Sort the people into: one clear tree match (propose person-link);
   several possible (ask_question, naming what would separate them);
   none (not in the tree: note whether a tree record is wanted, prompt
   12).
10. A name in doubt as a whole stays a lead. Report it; do not link it.

Part D: corrections and names in use
11. Where the evidence shows a name is misspelt, incomplete, or lacks a
    maiden name now known, propose name-correction. Write the new name
    in the convention. Keep ? and ??? unless the evidence removes the
    doubt. One hypothesis per name.
12. Where a caption, a signature or a relative shows what a person was
    actually called, save it as a name-form reference for that person.
    Then find_mentions for that form: other captions may now resolve.
13. Report: names read and how; duplicates proposed; links proposed;
    corrections proposed; questions for the user; names left as leads.
```

---

### 7. Reconstruct sets

Version `sets-1`. Tools: `search_assets`, `find_related_assets`, `get_asset_dossier`, `get_asset_image`, `propose_hypothesis`.

```text
Group the photographs in {{selection}} into sets: one sitting, one
occasion, or one film. Also pair fronts with reverses.

1. Pairs. For each photograph without faces, find_related_assets (reverse,
   scan-order, print-size). Propose asset-pair where the size agrees and
   the scans are adjacent, or the text refers to the other.
2. Copies. For each duplicate group, compare the descriptions; they may
   differ. Pool what they say.
3. Candidates. For each remaining photograph, find_related_assets with
   all signals. Take groups where at least two signals agree.
4. Confirm by looking, for candidate groups only: same backdrop and
   mount (one sitting); same clothes on the same people (one occasion);
   same border and paper, similar scenes (one film).
5. Propose asset-set for each confirmed group, stating its kind (sitting,
   occasion, film) and the signals. A sitting shares a date exactly; an
   occasion shares a day; a film shares a few years and usually a
   household.
6. For each set, list what can now be carried across: a date window from
   one member, a person named in one and visible in another.
```

---

### 8. Identify an unknown

Version `identify-2`. Version 2 resolves names through `resolve_name` and consults the letters. Tools: `get_asset_dossier`, `get_asset_image`, `resolve_name`, `find_mentions`, `search_tree_candidates`, `rank_people_for_face`, `get_cooccurrence`, `get_person_dossier`, `get_relationship`, `find_related_assets`, `record_evidence`, `propose_hypothesis`, `ask_question`.

```text
Work out who {{faceId or clusterId}} is. Follow the steps in order and do
not skip elimination.

1. Gather. For each photograph the subject appears in: get_asset_dossier.
   Make sure each has been read and dated (prompts 3 and 4). Note the
   date windows, the apparent age and sex in each, the known companions,
   and any text.
2. Text first. Does a caption name this person, by position or by
   count (T1)? Does an inscription name a sender (T2)? Does a kinship
   word resolve through the writer (T3)? Does a stated age give a birth
   year (T4)? Pass any name to resolve_name with the window and the
   companions; do not match it by eye. A name in doubtful reading is a
   lead only. If text settles it, go to step 8.
2a. Letters. find_mentions for the companions and for any name in the
   caption, within the window. Does a letter of that time say who was
   visiting, who lived at that place, or enclose a photograph like this
   one (M5, M9, M10)?
3. Describe the constraint: alive in which years, how old, which sex,
   which place, in whose circle.
4. Eliminate. search_tree_candidates with the window, age, sex, place,
   and relatedTo each known companion. Note how many were considered and
   how many remain. Also list the named Immich people who are not in the
   tree and who appear with the same companions (get_cooccurrence).
5. Compare. rank_people_for_face among the survivors, and without the
   restriction. Note first place, and whether the top places belong to
   one family (F4). Discount comparisons across many years (F5); use
   get_person_dossier referenceFaces to see what dates the candidate's
   photographs cover.
6. Context. For each surviving candidate: do they appear elsewhere with
   the same companions? Are they already in this photograph (H4)? Is
   there a couple or parent and child pattern (C2, C3)? Would they be
   expected at this occasion (G6)?
7. Weigh. Record the evidence. Rank the candidates. Always include "not
   recorded yet" and say honestly how it compares.
8. Conclude with one of:
   a. propose_hypothesis (face-is-person, cluster-is-person or
      name-cluster) at the confidence the evidence supports, with the
      alternatives and why each lost.
   b. Two or more remain: ask_question, saying who could answer and
      which photographs to show them.
   c. Not enough: record what was learned as evidence and say what new
      information would reopen it.
```

---

### 9. Match a family group

Version `family-1`. Tools: `get_asset_dossier`, `get_asset_image`, `match_family_composition`, `get_family`, `rank_people_for_face`, `record_evidence`, `propose_hypothesis`.

```text
Photograph {{assetId}} appears to show a family group. Find which family.

1. get_asset_dossier. Use the cached face observations, or read the
   photograph first (prompt 3). List each person: label, sex, age range.
   Say who looks like the parents, and the order of the children.
2. Take the date window from the cached dating, or date it first
   (prompt 4). Do not use a window that depends on the identities you
   are about to test.
3. match_family_composition with the members and the window, allowing
   one missing and one extra. Add places or surnames from the scope.
4. For each match, get_family at the best year. Check: is every child
   of the right age accounted for? Is anyone in the group unexplained?
   Was anyone dead by then? A fit that needs a living child to be absent
   is weaker.
5. If any member is already named, they must appear in the matched
   family in the right role. If not, the match is wrong.
6. Test the best match against similarity: for members with an Immich
   person, rank_people_for_face among that family.
7. One clear match: record it as family-structure evidence and propose
   an identity for each member, each depending on the others only
   through that evidence. Several matches: say what would separate
   them, usually a tighter date. None: the family may not be in the
   tree; say so.
```

---

### 10. Work a wedding

Version `wedding-1`. Tools: `search_assets`, `find_related_assets`, `get_asset_dossier`, `get_asset_image`, `find_tree_events`, `get_family`, `search_tree_candidates`, `rank_people_for_face`, `propose_hypothesis`.

```text
Identify the wedding in {{assetIds}} and the people at it.

1. Gather the set: find_related_assets for other prints of the same
   wedding (same dress, same church, same size and mount). Propose the
   asset-set.
2. Date and place the wedding from text, dress and setting (prompt 4).
3. Which marriage? find_tree_events (Marriage) in the window and places
   in scope. For each, check the ages of bride and groom against the
   couple in the photograph. If a named person is present, their
   relatives' marriages come first.
4. If no marriage in the tree fits, say so: the couple may not be in the
   tree. Continue with whoever is known.
5. With a marriage identified: the couple first. Then, from get_family
   for each side, list who would be expected: parents, siblings and
   their spouses, grandparents alive at the date, with ages at the date.
6. Work outward from the couple: those standing nearest are usually
   parents, best man and bridesmaids. Match the expected people to faces
   by age, sex and position, then test with rank_people_for_face among
   the expected.
7. Carry each identification across every print in the set.
8. Propose asset-event for the wedding, and an identity for each person
   you can support. For the rest, prepare a numbered contact sheet and a
   question for a relative.
```

---

### 11. Scan associations

Version `associations-1`. Tools: `get_cooccurrence`, `get_person_dossier`, `get_relationship`, `list_unknown_faces`, `search_assets`, `record_evidence`, `propose_hypothesis`.

```text
Scan the co-occurrence network in scope for patterns that suggest
identities or relationships. Do not look at images unless a step says
so.

1. get_cooccurrence for the network. For each community, summarise the
   members, and the place and period if the photographs give them.
2. Couples. Find pairs of adults of opposite sex who appear together
   often and often alone together. Where one is known and the other is
   a cluster or unlinked: who was the known person's spouse? Does the
   date range fit their marriage?
3. Parents and children. Find a child who appears repeatedly with the
   same adult. If the adult is in the tree, which of their children fits
   the child's age across the dated photographs?
4. Circles. For each unnamed cluster, list its three strongest known
   companions. Do those companions share a family, a household, a
   place? Use get_relationship between them.
5. Bridges. Who links two communities? A marriage between families often
   explains it; check the tree.
6. Gaps. Which close relatives of the most photographed people have no
   Immich person at all? They are likely to be among the unknowns.
   List them with their ages across the period.
7. Tree absentees. Which surnames or named people recur with no one in
   the tree? Report them as a group that may need tree records.
8. Record each pattern as evidence. Propose hypotheses only where a
   pattern, with elimination, points to one person. Otherwise list the
   leads in order of promise, each with the prompt that would follow it
   up.
```

---

### 12. Propose a tree record

Version `tree-record-2`. Version 2 confirms absence through `resolve_name` and writes structured names. Tools: `resolve_name`, `find_mentions`, `search_tree_candidates`, `get_person_dossier`, `get_family`, `propose_hypothesis`, `ask_question`.

```text
{{immichPersonId}} seems to have no record in the tree. Decide whether to
propose one, and what it should say.

1. Confirm absence. resolve_name with the name as typed, so that short
   forms, other given names, spellings, and maiden and married surnames
   are all tried. Then search_tree_candidates by the birth window implied
   by their photographs, their sex, and their companions' families.
   Report the near misses and why each is not them.
2. Check the scope's policy on creating tree records: relatives only, or
   anyone.
3. Assemble what is known, each with its evidence: name and its forms;
   sex; birth window from apparent ages in dated photographs or a stated
   age; places; relationships stated in text or supported by patterns.
   find_mentions for the person: letters may give an address, a
   relationship or a fuller name.
3a. Set out the name in parts for the tree: given names; birth surname
   (for a married woman, the maiden name if known; if it is not, enter
   the married surname marked as a married name, never as a birth name);
   married name; nickname; the name they were called by. Do not carry
   ???, brackets or question marks into the tree. If a part is unknown,
   leave it empty and say so in the note.
4. Enter dates as estimates, never as exact. Propose a relationship only
   where text or testimony states it. A pattern alone (often photographed
   with a family) is noted, not entered as kinship.
5. propose_hypothesis (new-tree-person) with the details, the family to
   attach to if supported, and the note that will go on the record.
6. If a relationship is likely but unproven, ask_question.
```

---

### 13. Challenge a hypothesis

Version `challenge-2`. Version 2 questions how names were read. Tools: `list_hypotheses`, `check_hypothesis`, `get_asset_dossier`, `search_tree_candidates`, `rank_people_for_face`, `get_cooccurrence`. Best run in a fresh session, so the reviewer has not seen the original reasoning.

```text
Try to show that hypothesis {{hypothesisId}} is wrong. You did not write
it. Your job is to find the weakness, not to agree.

1. list_hypotheses (full) for it. Restate the claim and the evidence in
   your own words.
2. check_hypothesis. Take every warning seriously.
3. For each item of evidence ask: could this be true and the claim still
   be false? Is it really independent of the others? What does it
   assume?
3a. Where the claim rests on a name: how was the name read? Is it a
   short form that fits other people too? Is any part unknown or
   doubtful? Does it come from an unchecked transcript? Would a
   different reading of the handwriting point elsewhere?
4. Find the best rival. Who else passes the same eliminations? Run
   search_tree_candidates with the constraints loosened by one step
   (wider window, wider age). Run rank_people_for_face without
   restricting the candidates. Consider a sibling, a parent or child of
   the same name, and someone not in the tree.
5. Look for contradiction. Does the person appear elsewhere in a way
   that conflicts: another place at the same time, a different age, the
   same photograph twice?
6. Follow the dependencies. If this rests on a date, what does the date
   rest on?
7. Verdict: stands; stands at lower confidence; or does not stand. Give
   the one fact that would settle it, and who or what could supply it.
```

---

### 14. Questions for the family

Version `questions-1`. Tools: `list_questions`, `list_hypotheses`, `list_unknown_faces`, `get_asset_image`, `ask_question`.

```text
Prepare a short set of questions for {{person}}, who may remember the
people in these photographs.

1. list_questions (open), and list_hypotheses that are deferred or at
   low confidence in scope. list_unknown_faces by value.
2. Choose at most {{n}} questions. Prefer those that would settle the
   most: a cluster in many photographs; a person whose identity would
   date or place a set; a choice between two named candidates.
3. Write each so it can be answered at a glance. Good: "In this
   photograph, is the woman numbered 3 Aunt Nell or her sister?" Poor:
   "Who are these people?"
4. For each, say which photograph and which numbered face to show
   (get_asset_image annotated or faces-sheet), and what you already
   believe, so the answer can confirm or correct it.
5. Add two open questions that only a person can answer: whose pouch
   this was; who wrote the captions.
6. Record each with ask_question. When answers come back, record each as
   testimony, with who said it and when, and how sure they were.
```

---

### 15. Session summary

Version `summary-2`. Version 2 closes the session row. Tools: `get_collection_overview`, `list_hypotheses`, `list_questions`, `end_session`.

```text
Summarise this session so that the next can continue without rereading
it.

1. What was done: photographs read and dated; evidence recorded;
   hypotheses proposed, accepted, rejected, applied.
2. What changed in Immich and Gramps, from the applications.
3. What is waiting for the user: hypotheses to review, in order of
   confidence; questions to put to relatives.
4. What was learned about the collection that is not in a hypothesis:
   a community, a place, a likely owner of a pouch.
5. Drafts left unfinished, and whether to continue or withdraw each.
6. The three most promising next steps, each with the prompt to use.
7. end_session with this summary condensed to a paragraph. Quote the
   investigation's short reference so the user can say "continue {ref}"
   next time.
```

---

### 16. Read a letter or postcard

Version `letter-1`. Tools: `search_documents`, `get_document_dossier`, `get_asset_image`, `save_document_transcript`, `save_document_reading`, `get_reference`, `save_reference`, `record_evidence`.

```text
Read document {{documentId}} and save what it says. Do not yet decide
who the people are.

1. get_document_dossier. If it has a checked transcript and a reading
   that is not stale, report them and stop.
2. Transcript. If there is none, or the user asks for a fresh draft:
   get_asset_image for each page and transcribe.
   - Write exactly what is there: spelling, abbreviations, line breaks
     where practical. Label pages. Include the address, date, salutation,
     signature, postscripts, and anything on an envelope or the address
     side of a card.
   - Mark doubt: [word?], [word / other?], [?], [...]. Names are where
     misreadings matter most: if a name could be read two ways, give
     both.
   - Describe the hand in a phrase (ink, slant, any distinctive letter).
   - save_document_transcript. It is a draft until a person checks it.
   If a transcript exists, read the pages against it and report any
   place where you would read differently. Do not overwrite it.
3. What kind of document: letter, postcard (which side is which),
   envelope, note. For a picture postcard, describe the picture side as
   a photograph (prompt 3) as well.
4. Parties. Who wrote it and to whom, in the words of the document: the
   signature, the salutation, the address panel. Keep the forms as
   written ("Your loving son, Ned"; "Dear Mother").
5. Date. As written. Then what else bears on it: postmark, stamp, a
   weekday with a day of the month (which years fit?), events referred
   to. Give a window and the candidate years. get_reference (postal) for
   stamps and rates; research and save_reference if none.
6. Places. The writer's address; the recipient's address; the postmark;
   places mentioned, each with the few words around it.
7. People mentioned. Every name and every kinship word or description
   that stands for a person ("Mother", "the baby", "your Fred", "the
   people next door"). For each: the words, the sentence it is in, and
   what is said about them.
8. Events. Births, marriages, deaths, illness, moves, visits, journeys,
   work, enlistment, leave. For each: who, where, when relative to the
   letter, and whether the writer saw it or reports it.
9. Photographs. Any mention of a photograph, snapshot, sitting or
   camera: enclosed, received, promised, described.
10. save_document_reading with all of the above, as written.
11. record_evidence (letter) for each statement that could bear on an
    identity, a date, a place or a relationship. One sentence each, with
    the quotation, first-hand or reported, and draft or checked
    transcript.
12. Report in six lines or fewer: who to whom, when, from where, what
    it tells us, and what it suggests looking for.
```

---

### 17. Mine the correspondence

Version `correspondence-1`. Tools: `search_documents`, `get_document_dossier`, `resolve_name`, `find_mentions`, `get_person_dossier`, `get_family`, `get_relationship`, `search_tree_candidates`, `search_assets`, `find_related_assets`, `get_asset_image`, `get_reference`, `save_reference`, `record_evidence`, `propose_hypothesis`, `ask_question`.

```text
Use the letters and postcards in scope to link people, places,
photographs and captions. Every document should already have a reading
(prompt 16).

Part A: the correspondents
1. search_documents. List the writers and recipients as written, with
   counts. A few people will account for most of the letters.
2. For each, resolve_name. Use everything the letters give: the date
   range (they were alive and adult, or a child writing home), the
   addresses, how they address each other, whom they mention. For a
   signature such as "your loving brother", resolve through the
   recipient once the recipient is known, and the reverse.
3. Propose document-parties where one person fits. Where a writer is
   clearly a real person the tree lacks, say so (prompt 12).
4. Custody. To whom are most of the letters addressed? That person or
   household probably kept the bundle, and perhaps the photographs
   stored with it. Record it; propose it to the user as a fact for the
   scope brief.

Part B: where people were
5. For each identified correspondent, list addresses by date from their
   letters and from letters addressed to them. Compare with the tree's
   residences. Propose tree-event (Residence) for each address the tree
   lacks.
6. Note absences and presences that the letters state: on leave, in
   hospital, away in service, staying with relatives, emigrated. Record
   each with its dates.

Part C: the names in use
7. From signatures and salutations, list what each identified person
   was called, and by whom. save_reference (name-form) for each,
   attached to the person.
8. find_mentions for each form across photograph descriptions and
   transcriptions. A caption that says "Ned" or "Fidge" may now
   resolve. Propose mention-is-person, and where the Immich name is
   wrong or incomplete, name-correction.

Part D: the people mentioned
9. For each mention not yet resolved, resolve_name with the writer as
   context, the letter's date as the window, and the correspondents'
   circle. Work nearest relatives first. Kinship words resolve through
   the writer.
10. Sort: one person fits (propose mention-is-person); several fit (say
    what would separate them); none fit (someone the tree lacks; group
    these by surname and report).
11. For events mentioned (a birth, a marriage, a death, a move): is it
    in the tree? If so, does the letter's date agree? If not, propose
    tree-event, citing the letter.

Part E: letters and photographs
12. For each reference to a photograph in a letter: search_assets for
    prints within the window, of that place, with those people or of
    that description. If one fits, propose document-refers-to-asset. The
    print gains a date and perhaps names.
13. For each visit, gathering or outing in a letter: search_assets for
    photographs of that window and place. A letter that says who was
    there is a list of expected people. Record it as evidence for those
    photographs; do not name faces from it alone.
14. Hands. Compare the handwriting of the main correspondents with the
    inscriptions on the backs of photographs (get_asset_image, region).
    Where a hand plainly matches, propose same-hand. The captions in
    that hand can then be read in that person's voice: "Mum" is their
    mother.
15. Go the other way: for photographs with accepted dates, places and
    people, find_mentions in letters near that date. A letter may
    explain the occasion.

Part F: report
16. Report: correspondents identified; addresses and events proposed;
    names in use learned; captions resolved; photographs linked to
    letters; hands matched; people the tree lacks; questions for the
    user or a relative. Give the three findings that unlock the most.
```

---

### Prompt chains

| Aim | Chain |
|-----|-------|
| Start an investigation | 1 → 2 |
| Prepare the ground | 6 (parts A and B) → 3 for every photograph with text → 5 for each studio → 4 → 7 |
| Name the unknowns | 11 → 8 for each lead; 9 for family groups; 10 for weddings |
| Connect to the tree | 6 (parts C and D) → 12 |
| When letters arrive | 16 for each document → 17 → 6 (part D) → 8 again for unknowns the letters bear on |
| Before review | 13 for each hypothesis at high or very high confidence |
| When stuck | 14 |
| Every session | 0 at the start, 15 at the end |

## Open questions

- Whether prompt 13 should be mandatory before a hypothesis can be accepted, and enforced by the server.
- Whether the charter should be delivered as the server's instructions field, so every client receives it without setup.
- How many photographs prompt 3 should read in one run before reporting. Proposed: twenty.
