# DES-010: Postcard pair presentation

**Traces to:** [DES-001](./DES-001-explore-demo-and-theme.md), [DES-004](./DES-004-asset-curation-panel.md)  
**Status:** Draft

The scan pipeline names the two sides of a postcard so they can be paired from `originalFileName` alone. This design is how Explore shows that pair: one grid tile of the writing, with a thumbnail of the picture, and both sides in the right-hand panel.

## Goals

- Treat a matched picture and writing side as one explorer item.
- Show the writing as the tile, with a thumbnail of the picture in the bottom right. Hovering that thumbnail shows a larger picture in front of the grid.
- On select, stack the same two images in the curation panel, picture above writing.
- Leave ordinary photos as one tile, in the same fixed-height row, and the existing single-image panel.

## Non-goals

- Embedding a pair id in EXIF, or stacking the two assets in Immich. Both would fight the scan pipeline: EXIF makes Immich drop width and height, and an Immich stack hides the writing side.
- Using the `card_message` tag as the pair link. That tag marks the writing side after import. The grid payload is not guaranteed to include tags.
- Changing capture. The filenames below are the contract.
- Bulk actions on the writing side. The tile tick selects the picture asset only.
- Face boxes on a postcard tile. They are measured against one full-tile image and would land across both halves.

## How the filename establishes a pair

Both sides share one timestamp. The side letter is the only difference. `--date-from-name` reads the `YYYY-MM-DD_HH-mm-ss` substring from either name, so both sides get the same date taken.

A one-second gap is not the link. Pairing would then need a clock difference, and a minute boundary hides the mate (`18-59-59` does not look like `19-00-00`).

### Pattern

```text
card_YYYY-MM-DD_HH-mm-ss_f.jpg    picture
card_YYYY-MM-DD_HH-mm-ss_r.jpg    writing, same timestamp
```

| Piece | Meaning |
|---|---|
| `card_` | Postcard duplex scan. Single-sided photos stay `photo_`. |
| `YYYY-MM-DD_HH-mm-ss` | Pair id and date taken. Identical on both sides. |
| `_f` | Picture side. Duplex page order is front, then back, for each sheet. |
| `_r` | Writing side. |
| `.jpg` | Capture always writes `.jpg`. |

### One hopper load

Capture renames the duplex pages after the scan. The base time is the button press, truncated to the whole second. Card `i` (zero-based; the first sheet fed is `0`) uses `base - i` seconds for both sides. The next card is one second earlier, so two cards never share a timestamp.

A press at `2026-12-01 18:42:54` with two cards:

| Sheet | Files | Date taken |
|---|---|---|
| 1 | `card_2026-12-01_18-42-54_f.jpg` and `card_2026-12-01_18-42-54_r.jpg` | 18:42:54 |
| 2 | `card_2026-12-01_18-42-53_f.jpg` and `card_2026-12-01_18-42-53_r.jpg` | 18:42:53 |

Across a minute boundary the pair still matches on sight. A card at 19:00:00 is `card_2026-12-01_19-00-00_f.jpg` and `card_2026-12-01_19-00-00_r.jpg`.

### Recovering the mate

Match `card_YYYY-MM-DD_HH-mm-ss_[fr].jpg`. Swap the side letter. Leave the timestamp unchanged.

A picture with no mate, or a writing side with no mate, stays a normal single image. `photo_` names are never part of a pair.

Both sides share a date taken, so Immich keeps them adjacent. Which side is on the left inside that second is not fixed by the filename. This presentation uses the side letter, not that grid order.

## User interface

Explore loads an album search of up to 500 assets. Each item already has `originalFileName`. Pair inside that loaded list. Do not fetch EXIF.

```mermaid
flowchart LR
  Query[Album search up to 500] --> Pair[Pair by filename]
  Pair --> Tile[One tile writing with picture thumbnail]
  Tile --> Select[Select the picture asset]
  Select --> Panel[Detail panel both sides]
```

### Grid tile

Explore tiles share one row height. Width follows the image so the full width stays visible, and padding fills the rest of the cell. People and Albums keep the square grid. Day groups in `src/components/grid/grouped-asset-grid.tsx` count every asset.

- Collapse each matched pair before render. The tile stays in the picture's place. The writing file is not its own tile.
- The cell is one row high, the same height as the other Explore tiles. Its width follows the writing side so the full width is visible, with padding when the aspect sits outside that width. A small thumbnail of the picture sits in the bottom right. Hovering it opens a larger picture above the grid.
- When Gramps holds a transcript for the pair, a text icon sits in the top left. Hovering the writing shows the message text in front of the grid. Selecting the card adds the transcript sections to the detail panel as read-only text, each shown in full. Clicking a section edits it, and leaving the field saves it. The Reviewer photo page uses the same editable sections in its side panel. On the Reviewer grid, hovering the writing lists every transcription field, not only the message.
- Click and keyboard select the picture asset id. The existing selection path is unchanged.
- The tick selects the picture id only.
- Group headers and the album count follow the collapsed list, so a card counts once. Subtract paired writing sides that are present in the loaded page from the server total.
- If the mate is not in the loaded page, show the one side that is present.

### Detail panel

`src/components/explore/explore-workspace.tsx` keeps the loaded assets and opens [DES-004](./DES-004-asset-curation-panel.md) for the selected id.

- Resolve the mate from those loaded assets with the same pair rule. No extra Immich call when both sides are on the page.
- Replace the single preview with two previews, labeled Picture and Message, picture on top and writing below. Each preview can open the existing full-size modal for that side.
- Tags, description, date, delete, and comments stay bound to the picture asset.
- If the mate is missing from the loaded page, show the one side that is present.

## Server / data flow

No new API. Pairing is a pure function of `originalFileName` on the assets the grid has loaded so far (`POST /api/immich/assets/query`, 100 per page, further pages as you scroll). A writing side that arrives on a later page pairs when that page loads.

## Open questions

- A pair split by the 500-asset page boundary shows as two singles until both sides are loaded together.
- A row wrap in the Immich grid can still place the picture at the end of one row and the writing at the start of the next. Curator avoids that by drawing one tile: the writing, with the picture as a thumbnail.
