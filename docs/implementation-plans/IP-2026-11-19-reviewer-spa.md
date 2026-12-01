# IP-2026-11-19: Reviewer SPA

**Traces to:** R-US-001, R-UC-001, R-DES-001, ADR-0005, ADR-0006  
**Status:** Done

## Goal

Ship Reviewer as a second SPA in this Next.js app: `/reviewer` select + review; Curator under `/curator/*`; Google gateway on `reviewer.bamsey.uk`; LAN unauthenticated.

## Prerequisites

- Immich running; `.env.local` with target API key and default album.
- gis-infrastructure nginx + Bamsey tunnel for public hostname work.

## Tasks

1. Reviewer docs tree (`user-stories/reviewer`, `use-cases/reviewer`, `designs/reviewer`); ADRs 0005–0006.
2. Move Curator App Router pages to `/curator/*`; update nav and hrefs; keep `/api`.
3. Reviewer routes, shell, grid, review page; comments POST as target.
4. nginx landing redirects + `reviewer.local` + Pi-hole; deny the other product prefix.
5. Bamsey oauth2-proxy, Google client, Cloudflare hostname.
6. `curator.bamsey.uk` on the same gateway (operator allowlist).

## Verification

- [x] Reviewer host: no Curator nav; `/` → `/reviewer`; `/curator/` 404
- [x] Curator: `/curator/explore`
- [x] Description autosave, comments as target, unknown-face assign, face↔list highlight, prev/next
- [x] Public Reviewer requires Google; `reviewer.local` does not
- [x] `npm run build` (full `npm run lint` still fails on pre-existing files; Reviewer/routing files lint clean)

## Out of scope

Tags, dates, locations, duplicates, raster edit, Admin in Reviewer; Next.js host path rewriting.
