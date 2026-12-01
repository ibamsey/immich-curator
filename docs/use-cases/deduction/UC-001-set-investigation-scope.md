# D-UC-001: Set the scope of an investigation

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich API, Gramps API, family_integration  
**Channel:** immich-curator MCP server at `http://10.0.2.77:3020/mcp`  
**Preconditions:**

- MCP server is running with a bearer token ([ADR-0008](../../adr/0008-mcp-server.md)).
- Immich and Gramps credentials are configured.

## Main flow

1. Ian states families, places, dates, collections, custodians, and name-convention notes in plain words, or as a structured brief ([scope-brief-template](../../designs/deduction/scope-brief-template.md)).
2. Cursor calls `set_scope` with a title and the fields given. Empty fields mean no limit on that axis.
3. The server stores the brief in `deduction_scope`, marks it active, and applies it to the in-memory snapshots ([ADR-0009](../../adr/0009-deduction-indexes-and-ledger.md)).
4. `get_scope` (and the `set_scope` result) reports counts of assets, faces, Immich people, tree people, tree families, and documents in scope, plus warnings (a place that matches nothing; a name that matches more than one person).

## Alternate flows

- An empty brief except the title means the whole library and the whole tree.
- Tightening the brief does not delete evidence or hypotheses recorded under a wider brief.
- `refresh: true` on a later read rebuilds the snapshots, then applies the same brief.

## Postconditions

- One active brief exists in `family_integration`.
- No Immich or Gramps record is created or updated.

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md)  
**Informs:** [D-DES-006](../../designs/deduction/DES-006-mcp-tool-specifications.md), [ADR-0009](../../adr/0009-deduction-indexes-and-ledger.md)
