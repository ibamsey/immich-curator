# US-006: Find a person from Cursor

## Narrative

Ian is working in Cursor on the family archive. He has a name, an Immich person id, or a Gramps id, and needs the matching person in both systems, including whether the curator already links them. Cursor reaches a server on the curator host over the LAN.

## Stories

As a **curator**, I want Cursor to find a person by name or id in Immich and Gramps, so that I can see both records and their link without opening each app.

## Acceptance criteria

- [x] One MCP tool accepts either a name or an id
- [x] A name search returns Immich matches, Gramps matches, and whether they are linked
- [x] An id may be an Immich person UUID, a Gramps handle, or a Gramps ID
- [x] The server listens on the curator host and is reached at `http://10.0.2.77:3020/mcp`
- [x] API keys and the MCP bearer token stay in the server environment, not in tool arguments or git

## Notes

- [UC-020](../use-cases/UC-020-find-person-by-name-or-id.md)
- [ADR-0008](../adr/0008-mcp-server.md)
