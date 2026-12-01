# Scope brief template

The background you give the agent before an investigation. It limits where the agent looks and tells it things only you know. It is stored with `set_scope` ([D-DES-006](./DES-006-mcp-tool-specifications.md)) and applied by every read tool.

Write it in plain words; the scope intake prompt ([D-DES-007](./DES-007-agent-prompts.md), prompt 1) turns it into the stored form and reports what it selects. Leave out anything you do not know. An empty brief means the whole library and the whole tree.

## What to supply

| Section | What to say | Why it matters |
|---------|-------------|----------------|
| Title | A name for the investigation | Hypotheses are filed under it |
| Families | Surnames, and one or two people in the tree to start from (name or Gramps ID) | Candidates are taken from these people's circles first |
| Places | Towns, counties or a region. For a region, list the counties and main towns it covers. | Tree places are plain text with no hierarchy. "West Country" matches nothing; "Devon" matches 338 people. |
| Dates | Earliest and latest year | Removes most of the tree at once: 92% of dated tree people were born before 1880 |
| Collections | Which albums, tags, pouches or specific photographs | Limits the photographs |
| Custodians | For each pouch or batch: whose it was, and who wrote the captions, if known | Turns "Mum" and "Uncle Fred" into named people (rule T3) |
| Correspondence | Which letters and postcards are included; who the main correspondents were, if you know; who kept the bundle; whether transcripts are yours or agent drafts | A letter's writer is the key to everything in it ([D-DES-008](./DES-008-letters-and-postcards.md)) |
| Names | Anything you know about how names were recorded: who typed the Immich names; known nicknames ("Fidge was …"); how you use a bare bracket or a trailing `?` | Names are loose; your reading of the convention settles the doubtful ones ([D-DES-009](./DES-009-names-and-transcription-conventions.md)) |
| Leave out | Photographs or people to ignore; the largest group size to work on | Keeps effort off large anonymous groups |
| Policy | Living people; private tree records; whether photographs may be sent to outside search services; who may be given a tree record | Privacy and the shape of the tree |
| Notes | Anything else: known occasions, people known to have emigrated, family stories | Often the decisive fact |

## Stored form

```json
{
  "title": "South Devon families, 1900–1950",
  "families": [
    { "surname": "Bamsey", "anchors": ["I0101", "I0045"] },
    { "surname": "Brain", "anchors": ["I0040"] }
  ],
  "places": [
    {
      "name": "South Devon",
      "includes": ["Devon", "Torquay", "Paignton", "Newton Abbot", "Widecombe", "Poundsgate", "Leusdon", "Ashburton"]
    }
  ],
  "dates": { "from": 1900, "to": 1950 },
  "collections": {
    "albumIds": [],
    "tagValues": ["archive/bag/orange/pouch6"],
    "assetIds": []
  },
  "custodians": [
    {
      "container": "archive/bag/orange/pouch6",
      "keptBy": "I0101",
      "annotatedBy": "I0044",
      "note": "Captions in blue ink are later additions"
    }
  ],
  "correspondence": {
    "include": true,
    "documentTags": ["Letter", "Postcard"],
    "knownCorrespondents": ["I0099", "I0045"],
    "keptBy": "I0045",
    "transcripts": "agent drafts, checked by Ian for letters before 1940"
  },
  "names": {
    "typedBy": "Ian, from the backs of prints and from memory",
    "bareBracket": "usually a nickname",
    "trailingQuestionMark": "identity in doubt",
    "knownForms": [{ "form": "Ned", "person": "I0099" }]
  },
  "exclude": { "assetIds": [], "personIds": [], "maxFacesPerAsset": 25 },
  "policy": {
    "livingPeople": "name in Immich; do not create or edit tree records",
    "letters": "none after 1960; none that mention living people",
    "privatePeople": "show names; do not write",
    "externalImageUpload": false,
    "createTreeRecordsFor": "relatives by blood or marriage"
  },
  "notes": "Fred and Lilian lived at Poundsgate from the 1930s. A branch emigrated to Western Australia."
}
```

The values are an illustration of the form. The custodians, correspondents, name readings and notes shown are placeholders, not facts. The one real entry is that Immich's `Ned Bamsey` is linked to the tree's Edward Bamsey (I0099).

## Examples in plain words

These show the kind of thing to write. The statements in them are invented.

**Narrow.**

> Orange bag, pouch 6 only. These were Fred and Lilian Bamsey's. Geoffrey wrote the captions later. Devon, 1925 to 1960. Ignore anything with more than twenty faces.

**By family.**

> The Brain family and whoever they married. Staffordshire and the Black Country: Rocester, Uttoxeter, Ashbourne, West Bromwich. Before 1940. I don't know whose photographs these were.

**With letters.**

> The letters tagged `Letter`, 1914 to 1919, with the photographs from the blue bag. Most are from Ned to his mother. My transcripts are checked; treat any others as drafts. Where I've typed a name with a question mark after it, I'm not sure it's them.

**By occasion.**

> Everything tagged `weddings`. Work out which wedding each is. Don't create tree records for guests who aren't family.

## What the agent reports back

After `set_scope`, the agent states:

- How many photographs, faces, Immich people, tree people, tree families, and letters and postcards the brief selects.
- How many of the selected letters have a transcript, and how many of those are checked.
- Any name it could not find, or that matches more than one person.
- Any place that matches nothing in the tree.
- What is missing that would help most. Usually: whose collection each pouch was.

## Changing the brief

Tightening the brief does not delete anything. Evidence and hypotheses recorded under a wider brief remain. Widening it is how an investigation that reaches a dead end is reopened: a candidate list of none is often a sign that the person lies outside the families or dates given.
