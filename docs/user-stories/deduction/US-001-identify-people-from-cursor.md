# D-US-001: Identify people in photographs from Cursor

## Narrative

Ian is working in Cursor on the family archive. Most faces in the photographs have no name. Some Immich names are short forms, misspellings, or carry `???`, `(nee …)`, or a question mark. The tree in Gramps holds the same people under different names, and many photographed people are not in the tree yet.

Ian sets a brief: these families, this region, these decades. The assistant surveys what is identified and what is not. It reads a photograph, dates it, ranks unnamed faces against named people, and searches the tree for who could have been alive then. Names are read by the convention, so `Ned Bamsey` is compared with Edward, not with every `(nee …)` name. The assistant records evidence and proposes who a face might be, with alternatives including “not in the tree yet”. Ian answers questions a relative might settle. Nothing is written to Immich people or to Gramps until a later story: this story is investigation and a ledger, not applying names.

Letters and postcards will be scanned into Gramps later. This story does not depend on them.

## Stories

**Ian (scope)**  
As **Ian**, I want to give the assistant families, places, dates and collections, so that it only looks where I asked.

**Ian (survey)**  
As **Ian**, I want a count of what is named, clustered, isolated, and still unknown, so that I can see where to work.

**Ian (date and place)**  
As **Ian**, I want a date window and place for a photograph, saved against that photograph, so that the tree can be searched for people who were alive then.

**Ian (propose an identity)**  
As **Ian**, I want ranked candidates for an unnamed face, with reasons and “not in the tree yet”, so that I can see the case before any name is written.

**Ian (names)**  
As **Ian**, I want loose Immich names parsed and matched to the tree by short forms, other given names, spelling, and maiden and married surnames, so that `Ned` finds Edward and does not match `(nee …)`.

**Ian (questions)**  
As **Ian**, I want the assistant to record a question for a relative, and to store the answer as evidence, so that what people remember is kept with the rest of the case.

## Acceptance criteria

- [ ] Cursor reaches the curator MCP server on the LAN and uses tools that join Immich and Gramps.
- [ ] A brief limits photographs and tree people; the assistant reports how many each brief selects.
- [ ] An overview reports counts of assets, faces, people, and the most useful unknowns.
- [ ] A photograph can be inspected (dossier and image) without changing it.
- [ ] A date window can be cached on a photograph as a proposed analysis; Immich people and Gramps records are not renamed or created.
- [ ] An unnamed face can be ranked against named people; the tree can be searched with lifespan and age checks; a hypothesis can be proposed and checked. No accepted write to people, faces, or links.
- [ ] Names are parsed by the convention. Searching “Ned” does not return `(nee …)` names; it can find Edward.
- [ ] A question can be recorded; an answer becomes testimony evidence.
- [ ] API keys and the MCP bearer token stay in the server environment.

## Notes

- Channel: immich-curator MCP (`http://10.0.2.77:3020/mcp`).
- Use cases: [D-UC-001](../../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-006](../../use-cases/deduction/UC-006-record-question-and-testimony.md).
- Designs: [D-DES-001](../../designs/deduction/DES-001-problem-and-approach.md)–[D-DES-009](../../designs/deduction/DES-009-names-and-transcription-conventions.md).
- ADR: [0008](../../adr/0008-mcp-server.md), [0009](../../adr/0009-deduction-indexes-and-ledger.md).
- Out of this story: accepting a hypothesis and writing it to Immich or Gramps; letter tools. Face distances from Immich `face_search` are [D-US-003](./US-003-compare-faces-by-distance.md).
