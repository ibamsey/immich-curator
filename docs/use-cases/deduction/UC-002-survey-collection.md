# D-UC-002: Survey a collection

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich API, Gramps API, ledger  
**Channel:** immich-curator MCP server  
**Preconditions:**

- [D-UC-001](./UC-001-set-investigation-scope.md): a brief is active, or the default is the whole library.

## Main flow

1. Ian asks how much of the collection is identified.
2. Cursor calls `get_collection_overview`.
3. The server returns counts of assets (by face-count band and named state), faces (named, clustered, isolated, manual), people (named, clusters, linked), ledger items, the ten unknowns of highest value, name-hygiene issues, and document counts (zero until letters are scanned).
4. Ian may ask for the work list: `list_unknown_faces` ordered by value.

## Alternate flows

- No brief: the overview covers the whole library.
- Letters not yet scanned: `documents` counts are zero.

## Postconditions

- No records are created or updated.

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md)  
**Informs:** [D-DES-006](../../designs/deduction/DES-006-mcp-tool-specifications.md)
