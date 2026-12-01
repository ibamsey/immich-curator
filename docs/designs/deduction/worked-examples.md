# Worked examples

Six cases from the live library, walked through the logic of [D-DES-003](./DES-003-deduction-logic.md) and the tools of [D-DES-006](./DES-006-mcp-tool-specifications.md). The sixth concerns names. There is no worked letter, because none has been scanned; cases 2 and 3 show postcard and reverse-side messages, which are worked the same way.

The facts quoted (descriptions, face counts, tree dates) were read on 2026-11-21. The reasoning shows the method. **The conclusions are not findings**: no image was examined and nothing was decided.

## 1. A stated age gives a birth year, and the tree says "not here"

**Photograph.** Two faces, both already named in Immich as `Edie ???` and `Thelma Bevan`. Description: `"Edie aged 2 1/2 years and her playmate Thelma Bevan Aged 4 yrs, Xmas 1916"`.

**Reasoning.**

| Step | Rule | Result |
|------|------|--------|
| The date is stated | D1 | Christmas 1916 |
| Ages with a date give birth years | T4 | Edie born about mid-1914; Thelma about 1912 |
| The caption names two people and there are two faces | T1 | The smaller child is Edie |
| "Playmate" | T3 | Thelma is not a relative; a neighbour's child |
| Search the tree for a girl born 1913 to 1915 | H1, H2 | Three people were born in those years; none is an Edith or similar |
| Test the near misses | H2, T5 | An Edith born May 1916 would be seven months old, not two and a half. An Edna born 1911 would be five, and Edna is not Edie. |
| Search for Thelma or Bevan | | No one |

**Outcome.** Neither child is in the tree. "Not recorded yet" is the leading candidate for both. For Edie, the open question is which family she belonged to, given that she was in this collection: a hypothesis of type `new-tree-person` waits on that. For Thelma, the brief's policy on non-relatives decides whether she gets a tree record at all.

**What it shows.** Elimination can prove absence. Without the "not in the tree" candidate, an agent would have been tempted to choose the Edith born in 1916.

**Tools.** `get_asset_dossier` → `save_asset_analysis` (transcription, dating) → `record_evidence` → `search_tree_candidates` (`bornBetween`, `sex`, `givenName`) → `ask_question`.

## 2. An addressed inscription identifies a household and a writer

**Photograph.** Five faces, none named. Description: `Uncle Fred, Auntie Lillian & Geoffrey / with love from / [Fidge?] & Gwen / 1937`.

**Reasoning.**

| Step | Rule | Result |
|------|------|--------|
| The date is stated | D1 | 1937 |
| It is addressed to three people | T2 | The recipients owned this print. They are probably not in it. |
| Find the recipients | T5, H1 | The tree has Frederick Alfred Bamsey (born 1905), his wife Lilian (born 1904) and their son Bernard Geoffrey (born June 1935). In 1937 Geoffrey was one or two, which fits a card addressed to all three. Immich's most photographed couple are `Fred Bamsey` and `Lillian Bamsey`, sharing 22 photographs. |
| "Uncle" and "Auntie" are relative to the senders | T3 | The senders are a niece or nephew of Fred or Lilian, with a partner or sibling |
| Who are the nieces and nephews? | G6 | Children of Fred's siblings and of Lilian's siblings, old enough to send a card in 1937 |
| "Gwen" | T5 | Immich has a named person `Gwen Beard`: a candidate to test, not a conclusion |
| Five faces, two senders | T2 | The photograph may show the senders with their children, or a group including them |
| The uncertain name recurs | P5 | Another photograph, of 38 faces, is inscribed `"To Grandma ... Love (Frolge, Frdge, Holge ?)"`. If it is the same hand, the two readings can be pooled, and "Grandma" narrows the writer further. |

**Outcome.** Three results before any face is compared: the print belonged to Fred and Lilian's household; the window is 1937; the candidates for the senders are a short, enumerable list of nieces and nephews.

**What it shows.** An inscription says more about who is *not* in the photograph and who owned it than about who is in it. Ownership then explains the kinship words in the rest of that household's prints.

**Tools.** `get_asset_dossier` → `find_people` → `get_family` (Fred's and Lilian's parents' families, `atYear: 1937`) → `get_relationship` → `search_assets` (`text`) for the recurring name → `get_asset_image` (region, to compare the handwriting) → `rank_people_for_face` (`among` the candidates).

## 3. A reverse supplies a caption in order

**Photographs.** A group of eight faces, none named, and a separate scan with no faces whose description is the text of its reverse: `Coralie's Cousin / Coralie & Phil / Coralie's Sister & Husband Michael / & their 2 daughters`. The front's description points to the reverse by file name.

**Reasoning.**

| Step | Rule | Result |
|------|------|--------|
| Pair the scans | P6 | Same sitting of the scanner, adjacent file names, one refers to the other |
| Count the people named | T1 | One cousin, a couple, a couple, two daughters: seven. Eight faces were detected. |
| Resolve the difference | H4, phase 1 | One detection may be a false face, or one person is unlisted. Look at the annotated image. |
| The caption is written from Coralie's point of view by someone else | T3, T7 | The writer knew Coralie's family but describes them through her: probably her husband's side |
| Find Coralie and Phil | T5 | Immich has `?oralie ???`, `Phillip ???` and `Philip Brain`; the tree has a Philip Brain. Two of these may be one person. |
| Order | T1 | If the caption runs left to right, positions follow: cousin; Coralie and Phil; sister and Michael; the daughters, probably in front |
| Check with apparent ages | H2 | Two children should be the daughters; the rest adults |

**Outcome.** Seven roles placed on eight faces, two of them probably naming existing Immich people, one name-reconciliation lead (the Philips), and four people (cousin, sister, Michael, daughters) who are likely not in the tree.

**What it shows.** Faceless scans are evidence. Pairing them is the first task, not housekeeping.

**Tools.** `find_related_assets` (`reverse`) → `propose_hypothesis` (`asset-pair`) → `get_asset_image` (annotated) → `save_asset_analysis` (faces) → `rank_people_for_face` for the two candidates → `propose_hypothesis`.

## 4. A studio gives a place and, after research, a date

**Photographs.** Two scans described `Studio: Scott Galloway, Torquay`: a portrait with one face, and a scan with no face noting that the mount is embossed. Four descriptions in the library mention Torquay.

**Reasoning.**

| Step | Rule | Result |
|------|------|--------|
| Pair the scans if they are one object | P6 | To check by size and scan order |
| Research the studio once | D4 | Trading years, saved as a reference and reused for every Scott Galloway print |
| Date the sitting | D5, D6 | Mount style and clothing give a second window; intersect with the studio's years |
| Place | T6, L1 | Torquay, so South Devon. A resort: the sitter may have been a visitor, so this is moderate evidence of residence. |
| Candidates | H1 to H3 | For a window around 1925, 79 tree people were plausibly alive with an event in Devon. Sex and an age band reduce that to a handful. No one in the tree has a residence recorded at Torquay itself, so the match is by county. |
| Compare | F7 | Rank among the survivors |

**Outcome.** A candidate list of a few people from a photograph with no name on it.

**What it shows.** Place works through the brief: "Torquay" matches nothing in the tree as text, while "Devon" matches 338 people. The brief must say that Torquay, Paignton and Newton Abbot are South Devon.

**Tools.** `get_reference` (studio) → web research → `save_reference` → `get_asset_image` → `save_asset_analysis` (dating) → `search_tree_candidates` (`window`, `places`, `sex`, `age`) → `rank_people_for_face`.

## 5. Two large groups, two different values

**Photograph A.** 58 faces, none named. Description: `Rocester Choral Society April 12th 1910`.

**Photograph B.** 35 faces, 32 named. Description: `Leusdon Home Guard and First Aiders`.

**Reasoning for A.**

| Step | Rule | Result |
|------|------|--------|
| Date and place are stated | D1, L1 | 12 April 1910, Rocester, Staffordshire |
| Which branch | L2 | The Staffordshire families: 74 tree people have an event in Staffordshire |
| Who could be there | H1, H2 | Members of those families who were adults, or older children, in 1910 |
| Compare | F1, F7 | Run ranking only for faces of adequate size, only among the survivors, and accept only first places |
| The rest | | Leave them. Most of a choral society are not relatives. |

**Reasoning for B.**

| Step | Rule | Result |
|------|------|--------|
| Date | D7 | The Home Guard existed from 1940 to 1944: a five-year window with no further research |
| Place | L1 | Leusdon, near Poundsgate, on Dartmoor |
| 32 names | Testimony | Someone who knew them named the group. These are the anchors for the Poundsgate community. |
| Effect on the network | C5 | Thirty-two named people make up to 496 pairs, out of 698 pairs in the whole library. Weight it by the inverse of its size, or it swamps every other association. |
| Reference faces | F5 | Each named man has a face dated within five years: a comparison point at a known age |
| The three unnamed | C1 | Members of the same unit: local men of service age or older in the early 1940s |

**What it shows.** A large group is worth little for naming its own faces and a great deal for dating, placing and anchoring. Whether it is worth working depends on whether it is captioned.

**Tools.** `get_asset_dossier` → `save_asset_analysis` (dating) → `find_tree_events` / `search_tree_candidates` (`places`, `window`) → `rank_people_for_face` (`among`) → `get_cooccurrence` (`weightByGroupSize`).

## 6. Names that do not match as text

**The names.** Six Immich people, with the tree person each is linked to or may be. The first five links exist today and were read with `find_people`. Rules are in [D-DES-009](./DES-009-names-and-transcription-conventions.md).

| Immich name | Tree person | What separates the two names | Rule | Grade |
|-------------|-------------|------------------------------|------|-------|
| `Ned Bamsey` | Edward Bamsey (I0099) | Ned is a short form of Edward | N4 | `form` |
| `Geoffery Bamsey` | Bernard Geoffrey Bamsey (I0044) | Known by his second given name; two letters transposed | N5, N6 | `form` |
| `Matilda Brain` | Caroline Matilda Halliday (I0041) | Known by her second given name; Immich has her married surname, the tree her birth surname | N5, N7 | `form` |
| `Lillian Bamsey` | Lilian Helena Brian (I0045) | One letter in the given name; married surname against birth surname | N6, N7 | `form` |
| `Edna Harvey (nee Brain))` | Edna Philis Brain (I0043) | The maiden name is in the convention, behind a stray bracket | N1, N7 | `form` |
| `?oralie ???` | not linked | A first letter that could not be read; surname unknown | N2, N3 | `pattern` |

**Reasoning for `Matilda Brain`,** as if the link did not exist.

| Step | Rule | Result |
|------|------|--------|
| Parse | N1 | Given Matilda; surname Brain; no marks |
| Look for a Matilda Brain in the tree | | No one has that given name and surname as written |
| Try every given name | N5 | Six tree women have Matilda among their given names: two Smithers, and a Blunden, a Gilkes, a Raymant and a Halliday. None is a Brain by birth. |
| Try the surname as a married name | N7 | Look among the six for one whose husband is a Brain. Not checked here; the existing link says it is Caroline Matilda Halliday. |
| A name is not an identity | N11, H1, H2 | Her dates must fit the photographs `Matilda Brain` appears in. Not checked here. |
| Record what was learned | N10 | She was called Matilda, not Caroline: a call name for the tree, and a `name-form` reference for every other caption about her |

**Reasoning for `?oralie ???`.**

| Step | Rule | Result |
|------|------|--------|
| Parse | N1, N2 | Given name matches the pattern `?oralie`; the surname counts for nothing |
| Search the tree for the pattern | N3 | No one. She is not recorded, or is recorded under another name. |
| Search the descriptions for the pattern | N3 | The reverse in case 3 was transcribed as `Coralie's Cousin / Coralie & Phil / …`, with no mark of doubt |
| Is it the same woman? | N11 | Only if `?oralie ???` has a face in that group, or in a photograph tied to it. This is the step that needs checking. |
| If so, propose a correction | N3 | `name-correction` to `Coralie ???`. The surname stays `???`: nothing here gives it. |

**A caution from the tree itself.** `Lillian Bamsey`'s tree surname is entered as "Brian". The rest of that family is recorded as Brain. Tolerant spelling (N6) has to apply to the tree as well as to Immich, and this one is worth a question to you rather than a silent correction.

**What goes wrong without the rules.** `Shelia Bamsey (nee Reed)` was split at its last space when her tree record was created, giving a given name of `Shelia Bamsey (nee` and a surname of `Reed)` (I0504). A search of `find_people` for "Ned" returns `Ned Bamsey`, then every name containing `(nee …)`, and no other Edward.

**What it shows.** In all five linked pairs the right person is found only through a rule about names, and in most of them through two rules at once. A letter signed "Ned", or one that begins "Dear Matilda", would be read the same way; and once a letter shows which name a person used, the question is closed for every caption (rule M8).

**Tools.** `resolve_name` (returns the parsed name, candidates and grades) → `get_person_dossier` (`names`) → `search_tree_candidates` (`name`, `window`) → `search_assets` (`text`) → `propose_hypothesis` (`name-correction`, `person-link`) → `save_reference` (`name-form`).
