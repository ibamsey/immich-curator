# ADR 0008: LAN MCP server for Immich and Gramps

- **Status:** Accepted
- **Date:** 2026-11-21
- **Deciders:** Ian (operator)
- **Related:** [ADR-0001](./0001-server-side-immich-api.md), [ADR-0007](./0007-gramps-immich-integration.md), [UC-020](../use-cases/UC-020-find-person-by-name-or-id.md)

## Context

Cursor needs to answer questions that span the Immich library and the Gramps tree. Those APIs are already called from server modules in this repo, with keys in `.env.local`. The server must run on the curator host and be reachable from other machines on the LAN. A stdio process started by one Cursor window would not do that, and putting the endpoint on the Next.js port would publish it through the public curator site.

This host has two LAN addresses. Ethernet is `10.0.2.71`. Wifi is `10.0.2.77`, which is the address used for Immich. Immich itself stays on `127.0.0.1:2283`.

## Decision

1. Ship an **HTTP MCP server** in this repo (`src/mcp/`). A user systemd unit binds `0.0.0.0:3020`. Clients use `http://10.0.2.77:3020/mcp`. Nginx does not proxy this port. Port 3010 stays RecorderMate.
2. Tools call the **existing Immich and Gramps modules** (`src/lib/immich/`, `src/lib/gramps/`, `src/lib/people/`). New tools are registered in `src/mcp/server.ts`. The factory returns a new server per request.
3. Every request must send `Authorization: Bearer <CURATOR_MCP_TOKEN>`. The token lives in `.env.local` and in the operator's Cursor config, never in git. `Host` must be `10.0.2.77`, `10.0.2.71`, `127.0.0.1`, or `localhost`.
4. `server-only` guards those modules for the Next.js bundle. This process is also server-side, so it runs Node with `--conditions=react-server` and a resolve hook that treats `server-only` as an empty module.
5. The first tool is `find_people` ([UC-020](../use-cases/UC-020-find-person-by-name-or-id.md)): one of `name` or `id` (Immich UUID, Gramps handle, or Gramps ID).

`npm run mcp` starts the same process.

## Consequences

### Positive

- One code path for Immich, Gramps, and person links.
- Any Cursor on the LAN can use the tools. Keys stay on the curator host.
- Further tools are additional registrations, not new services.

### Negative / trade-offs

- The MCP process is a second Node process beside Next. It must be restarted to pick up code changes.
- A bearer token is a shared secret. Losing it exposes read access to people in both systems.

## References

- [US-006](../user-stories/US-006-find-person-from-cursor.md)
- [IP-2026-11-21-mcp-find-people](../implementation-plans/IP-2026-11-21-mcp-find-people.md)
- [MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/)
