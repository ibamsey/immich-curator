# D-UC-005: Reconcile names

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich people, Gramps people, name parser  
**Channel:** immich-curator MCP server  
**Preconditions:**

- Named Immich people exist. Some names use `???`, `(nee …)`, `(aka …)`, short forms, or doubtful readings ([D-DES-009](../../designs/deduction/DES-009-names-and-transcription-conventions.md)).

## Main flow

1. Ian asks who a typed name might be, or how the loose names in Immich read.
2. Cursor calls `resolve_name` with the name as typed. The server parses it and matches Immich people and tree people by short forms, any given name, spelling, and maiden or married surnames. Each candidate has a grade (`exact`, `form`, `spelling`, `partial`, `pattern`) and an explanation.
3. `find_people` for a name uses the same matcher. Searching “Ned” returns Ned/Edward, not names containing `(nee …)`.
4. `get_collection_overview` hygiene lists unknown parts, uncertain names, and names the parser could not read cleanly.
5. A `name-correction` hypothesis may be proposed. It is not applied in this story.

## Alternate flows

- A bracket without `nee` or `aka`, or a trailing `?`, is flagged. The brief may say how those marks are usually meant.
- `find_mentions` finds the same name in descriptions and cached transcriptions.

## Postconditions

- No Immich name is rewritten. No Gramps name is rewritten. I0504 is left as it is.

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md)  
**Informs:** [D-DES-009](../../designs/deduction/DES-009-names-and-transcription-conventions.md)
