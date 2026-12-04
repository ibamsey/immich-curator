# IP-2026-12-02: Postcard pair presentation

**Traces to:** [DES-010](../designs/DES-010-postcard-pair-presentation.md)  
**Status:** Done

## Goal

Explore shows a matched postcard picture and writing side as one item: the writing fills the grid tile, with a thumbnail of the picture in the bottom right, and both sides in the detail panel. Pairing uses `originalFileName` on the assets already loaded.

## Tasks

1. Pure pair helper in `src/lib/assets/postcard-pair.ts` plus unit tests. Match `card_YYYY-MM-DD_HH-mm-ss_f.jpg` with `_r` only.
2. Explore opts in via `pairPostcards` on the shared grid. Collapse writing sides that have a picture in the loaded page. Album and day counts drop those sides. Pair tiles use the Explore row: fixed height, width from the writing side, picture thumbnail in the bottom right. They have no face boxes.
3. Detail panel stacks Picture and Message when the writing side is in the loaded page. Tags, description, date, delete, and comments stay on the picture.

## Verification

- [x] `npm test` for `postcard-pair` (8 tests)
- [x] `eslint` on the files this plan changes. `npm run lint` still fails on existing `react-hooks/set-state-in-effect` findings in other files.
- [x] Explore on the deployed app: the two loaded card scans (`18-23-17_f` and `18-23-16_r`) stay separate square tiles, because the timestamps differ. A `photo_` tile stays square and opens a single detail panel. No matched `_f`/`_r` pair is in the album, so the tall tile was not on screen.

## Out of scope

- A pair split across the 500-asset page (each side stays a single until both are loaded)
- Immich stacks, EXIF pair ids, and bulk actions on the writing side
