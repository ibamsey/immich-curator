# UC-020: Find a person by name or id

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich API, Gramps API, person-link table  
**Channel:** immich-curator MCP server (`find_people`) at `http://10.0.2.77:3020/mcp`  
**Preconditions:**

- [UC-012](./UC-012-configure-curator-identity.md): target Immich API key configured
- Gramps API token and family integration database configured ([ADR-0007](../adr/0007-gramps-immich-integration.md))
- `CURATOR_MCP_TOKEN` is set, and Cursor sends it as a bearer token ([ADR-0008](../adr/0008-mcp-server.md))

## Main flow

1. The operator asks Cursor to find a person and supplies either a name or an id.
2. The `find_people` tool rejects a call that sets both or neither.
3. **Name.** The server searches Immich and Gramps, then applies the same catalogue merge as the app: linked records become one `linked` hit; one Immich person and one Gramps person with the same display name and no link become `unlinked-pair`.
4. **Id.** An Immich UUID loads that person and, when a person link exists, the Gramps person. A Gramps handle or Gramps ID loads that person and, when a person link exists for this Immich owner, the Immich person.
5. The tool returns each hit with `displayName`, `link`, and the Immich and Gramps identifiers it found. A missing id returns an empty list. If one side of a link cannot be loaded, the hit still returns with `warning`.

## Alternate flows

- The request has no bearer token, or the `Host` is not this machine. The server refuses it before any Immich or Gramps call.
- Immich is unavailable during a Gramps id lookup. The Gramps person is still returned, with `warning` describing the failed link check.
- Gramps search fails during a name lookup. Immich hits are still returned (same behaviour as the catalogue search).

## Postconditions

- No Immich or Gramps record is created or updated.

**Traces to:** [US-006](../user-stories/US-006-find-person-from-cursor.md)  
**Informs:** [ADR-0008](../adr/0008-mcp-server.md)
