# IP-2026-11-21: Duplicate cards show metadata and merge before delete

**Traces to:** US-004, UC-016, DES-009  
**Status:** Done

## Goal

On `/curator/duplicates`, show each copy’s description and faces, and merge curated metadata onto the kept photo when the file being removed has details the kept photo lacks.

## Tasks

1. Pure plan in `src/lib/duplicates/discard-plan.ts` plus unit tests.
2. Enrich `GET /api/immich/duplicates` with faces, albums, and pixel size. Leave raw `getDuplicateGroups()` for deduction.
3. `POST /api/immich/duplicates` discards one asset after applying the plan.
4. Cards and confirm dialog in the duplicates workspace.
5. Docs: US-004, UC-016, DES-009, indexes.

## Verification

- [x] `npm test` for `discard-plan`
- [x] `npm run lint`
- [x] Dev server: `/curator/duplicates` shows descriptions and face names; a copy that only has a caption or a catalogue tag offers **Merge & delete**; a copy with nothing extra offers **Delete**

## Out of scope

- People → Duplicates (name clusters, UC-017)
- Shared-link copy, sidecar copy, scan-time copy
