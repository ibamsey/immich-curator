# ADR 0005: Two SPAs, path prefixes, nginx landing redirect

- **Status:** Accepted
- **Date:** 2026-11-19
- **Deciders:** Operator
- **Related:** [ADR-0003](./0003-tech-stack-and-engineering-practices.md), [R-DES-001](../designs/reviewer/DES-001-reviewer-shell-and-review.md)

## Context

The repo ships two products: **Curator** (operator workspace) and **Reviewer** (library-owner simple app). They share Immich server code. Users must open each product at its own root URL without seeing the other product’s menu. Next.js has a single `basePath`. Host-based path rewriting (public `/photo` vs LAN `/reviewer/photo`) needs middleware plus dual-mode link helpers.

## Decision

1. **One Next.js process**, two App Router trees:
   - Reviewer: `/reviewer`, `/reviewer/photo/[assetId]`
   - Curator: `/curator/explore`, `/curator/people`, … (moved from `/explore`, …)
   - Shared: `/api/*`, `/_next/*`
2. **Links always use those prefixes.** No Next.js middleware that maps host paths onto prefixes. No `reviewerHref()` helper.
3. **Hostnames only land:** nginx `location = / { return 302 /reviewer; }` (or `/curator/explore`). Reviewer vhosts `404` `/curator/`; curator vhosts `404` `/reviewer/`.
4. LAN without a hostname: both prefixes on `:3000`. App root `/` redirects to `/curator/explore`.

## Consequences

### Positive

- One URL space; Link `href`s are the real paths.
- Product folders match URLs (`src/app/reviewer`, `src/app/curator`).
- Host isolation is nginx, not application routing.

### Negative / trade-offs

- Address bar shows `/reviewer` (and `/curator/explore`) after the landing redirect.
- Curator bookmarks at `/explore` need a one-time redirect or update.

## References

- [R-US-001](../user-stories/reviewer/US-001-geoff-reviews-photos.md)
- [R-UC-001](../use-cases/reviewer/UC-001-select-view-edit-photo.md)
