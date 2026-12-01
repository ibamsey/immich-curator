# IP-2026-11-21: LAN MCP server and find_people

**Traces to:** US-006, UC-020, ADR-0008  
**Status:** Done

## Goal

Run an HTTP MCP server on the curator host at `http://10.0.2.77:3020/mcp` and expose one tool that finds people in Immich and Gramps by name or id.

## Prerequisites

- `.env.local` with the curator Immich key, Gramps settings, and `CURATOR_MCP_TOKEN`
- Node 20+

## Tasks

1. Add `@modelcontextprotocol/server`, `@modelcontextprotocol/node`, and `src/mcp/` HTTP entry that reuses the existing clients.
2. Implement `findPeople` for a name (catalogue search) or an id (Immich UUID, Gramps handle, Gramps ID), including person links.
3. Listen on `0.0.0.0:3020` with a bearer check and a host allowlist. Install the user systemd unit. Point Cursor at the LAN URL.

## Verification

- [x] `npm test` covers name merge, id join, and unknown id
- [x] An unauthenticated POST to `http://10.0.2.77:3020/mcp` is rejected
- [x] An authorized `tools/call` for `find_people` returns people from the live APIs

## Out of scope

- Further tools (media, families, writes)
- Publishing port 3020 through nginx
- Changing `IMMICH_SERVER_URL`
