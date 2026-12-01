# ADR 0006: Google gateway auth vs Immich target actor

- **Status:** Accepted
- **Date:** 2026-11-19
- **Deciders:** Operator
- **Related:** [ADR-0001](./0001-server-side-immich-api.md), [ADR-0002](./0002-curator-operator-and-target.md)

## Context

Reviewer will be on the public internet (`reviewer.bamsey.uk`). Curator will follow (`curator.bamsey.uk`). LAN users should not sign in. Google login already exists for Datamire (Authentik + OAuth2 Proxy, cookie `.datamire.uk`), which cannot cover `bamsey.uk` and must not grant GIS access to the library owner.

Immich mutations in this app already run as the configured **target** API key on the server. Browser Google identity is not an Immich user session.

## Decision

1. **Gateway:** nginx `auth_request` to a **Bamsey** oauth2-proxy (`provider=google`, cookie domain `.bamsey.uk`). Unauthenticated public requests go to Google. Allowed emails are an env allowlist (Reviewer: library owner + operator; Curator public: operator only).
2. **LAN skip:** `reviewer.local` / direct `:3000` have no `auth_request`. Public hostnames always require Google (Cloudflare hides LAN source IPs).
3. **Immich actor unchanged:** Route Handlers keep using the target key for library writes ([ADR-0001](./0001-server-side-immich-api.md)). Reviewer **comments** post as **target**; Curator comments stay **operator**.
4. The Next.js app does not implement Google login and never puts API keys in the browser.
5. Do **not** add the library owner to Datamire `gis-users`.

## Consequences

### Positive

- Family photos stay on `bamsey.uk`, separate from GIS SSO.
- LAN remains frictionless.
- Immich attribution for Reviewer edits matches the library owner.

### Negative / trade-offs

- Google identity is access control only; it does not switch Immich users.
- A second oauth2-proxy (Bamsey) is required beside the Datamire proxy.

## References

- [R-US-001](../user-stories/reviewer/US-001-geoff-reviews-photos.md)
- [R-UC-001](../use-cases/reviewer/UC-001-select-view-edit-photo.md)
