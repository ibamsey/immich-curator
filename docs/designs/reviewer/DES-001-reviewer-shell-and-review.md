# R-DES-001: Reviewer shell and review layout

**Traces to:** [R-UC-001](../../use-cases/reviewer/UC-001-select-view-edit-photo.md), [R-US-001](../../user-stories/reviewer/US-001-geoff-reviews-photos.md)  
**Status:** Accepted  
**Related:** [ADR-0005](../../adr/0005-two-spas-path-prefixes.md)

## Goals / non-goals

**Goals**

- Simplest possible UX: Photos only.
- Select (album + large grid) then review (large image + details).
- No Curator navigation.

**Non-goals (v1)**

- Tags, dates, locations, duplicates, raster edit, Admin, People catalogue.
- Host-based path rewriting or dual-mode link helpers.

## Routes

| Path | Screen |
|------|--------|
| `/reviewer` | Album dropdown + large thumbnail grid |
| `/reviewer/photo/[assetId]?albumId=` | Review: image + description, people, comments |

Curator lives under `/curator/*`. Shared handlers stay at `/api/immich/*`.

Hostnames only **land** the browser: nginx `302 /` → `/reviewer` on Reviewer hosts; `/curator/` is 404 there.

## Shell

Minimal top bar: product name **Reviewer**, optional connection hint. No left nav of Curator items. Grid and review share this shell.

## Select

- Album `<select>` (target albums from existing list API). Default: configured default album. The option count is Immich's asset count, which includes both sides of a postcard.
- Fit-width thumbs, the same row as Explore: one height, width from each image, padding when the aspect is outside that width. Click → `/reviewer/photo/{id}?albumId=`.
- A postcard pair from [DES-010](../../DES-010-postcard-pair-presentation.md) is one tile. The tile shows the writing, with the picture as a thumbnail in the bottom right, and the link is the picture id. Hovering the thumbnail shows a larger picture in front of the grid. When a transcript is stored, a text icon sits in the top left and hovering the writing shows the message. A side with no mate stays a single tile.
- No query bar, ticks, face boxes, or RHS panel.

## Review layout (desktop)

```
┌─────────────────────────────────────────────────────────────┐
│ Reviewer                                                    │
├──────────────────────────────────┬──────────────────────────┤
│                                  │ Description (click edit) │
│  [<]    LARGE IMAGE        [>]   │ People                   │
│         face boxes               │  - Name (highlight)      │
│                                  │  - Unknown → assign      │
│                                  │ Comments                 │
│                                  │  - existing rows         │
│                                  │  - [empty compose]       │
└──────────────────────────────────┴──────────────────────────┘
```

- When a transcript is stored for the card, the side panel lists every transcription section above the description.
- A postcard pair stacks Picture over Message in the photo column. Picture keeps the face boxes, chevrons, and position label. Message is the same zoomable image without face boxes or chevrons. Description, people, and comments stay on the picture. A writing URL whose picture is in the loaded album redirects to that picture. Prev/next counts one card, not two files.
- Prev/next chevrons overlay the left and right of the photo (collapsed album order); also ArrowLeft / ArrowRight when not typing, and one-finger swipe on touch when the photo is not zoomed. Swipe on the message moves by card too.
- Zoom the photo: mouse wheel (toward the cursor) or two-finger pinch on a trackpad/iPad. Drag to pan while zoomed; zooming out to fit clears the pan.
- Face overlay on the image; shared `faceBoxOnImage` helpers. Boxes are redrawn in screen space so stroke and name type stay a constant size while the rectangle tracks zoom.
- Highlight is local: hover or click a name or face and the pair lights up (`hoveredFaceId` over `selectedFaceId`). Selecting a face zooms and centres it at about 1/5 of the photo pane (no fill on the box). Deselect returns to fit.
- Unknown: `PersonNameAssignField` (search/create). No merge panel, geometry, crop, or delete.
- Description: click-to-edit textarea; autosave on blur via `PUT /api/immich/assets/{id}`.
- Comments: existing activities API; POST as **target**. Oldest at top; empty compose always visible.

## Components

New under `src/components/reviewer/`. Do not reuse Curator `AppShell` / `SideNav`.
