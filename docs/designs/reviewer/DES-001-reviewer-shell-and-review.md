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
- A postcard pair from [DES-010](../../DES-010-postcard-pair-presentation.md) is one tile. The tile shows the writing, with the picture as a thumbnail in the bottom right, and the link is the picture id. Hovering the thumbnail shows a larger picture in front of the grid. When a transcript is stored, a text icon sits in the top left and hovering the writing lists every transcription field (message, attribution, address, other handwriting, postmark, location, stamp, posting date, date basis, and review notes). The popup scrolls when the text is longer than the screen. A side with no mate stays a single tile.
- No query bar, ticks, face boxes, or RHS panel.

## Review layout (desktop)

```
┌─────────────────────────────────────────────────────────────┐
│ Reviewer                                                    │
├──────────────────────────────────┬──────────────────────────┤
│                                  │ Comments (save on blur)  │
│  [<]    LARGE IMAGE        [>]   │  - [empty compose]       │
│         face boxes               │  - existing rows         │
│                                  │ Transcription            │
│                                  │ Description (click edit) │
│                                  │ People                   │
└──────────────────────────────────┴──────────────────────────┘
```

- The side panel starts with the comment box. Leaving the box saves a non-empty comment as the target and clears the box. There is no save button. Existing comments stay under the box, oldest at the top.
- When a transcript is stored for the card, the side panel lists every transcription section under the comments and above the description. Each section is read-only text, shown in full, until it is clicked. Leaving the field saves it and shows the full text again. There is no save button.
- A postcard pair lays the two sides in the photo column like two cards, one set on the other and shifted. The message (`_r`) sits in the top right, about two thirds of the column’s width and height, and stays in front. The picture (`_f`) sits lower and a little to the left, the same size, so its left and bottom edges show past the message. Moving the pointer over the visible picture brings that card in front; leaving it restores the message. Picture keeps the face boxes. Chevrons and the position label sit on the column, above both cards. Message is the same zoomable image without face boxes. Description, people, and comments stay on the picture. A writing URL whose picture is in the loaded album redirects to that picture. Prev/next counts one card, not two files.
- Prev/next chevrons overlay the left and right of the photo (collapsed album order); also ArrowLeft / ArrowRight when not typing, and one-finger swipe on touch when the photo is not zoomed. Swipe on the message moves by card too.
- Zoom the photo: mouse wheel (toward the cursor) or two-finger pinch on a trackpad/iPad. Drag to pan while zoomed; zooming out to fit clears the pan.
- Face overlay on the image; shared `faceBoxOnImage` helpers. Boxes are redrawn in screen space so stroke and name type stay a constant size while the rectangle tracks zoom.
- Highlight is local: hover or click a name or face and the pair lights up (`hoveredFaceId` over `selectedFaceId`). Selecting a face zooms and centres it at about 1/5 of the photo pane (no fill on the box). Deselect returns to fit.
- Unknown: `PersonNameAssignField` (search/create). No merge panel, geometry, crop, or delete.
- Description: click-to-edit textarea; autosave on blur via `PUT /api/immich/assets/{id}`.
- Comments: existing activities API; POST as **target** when the compose box loses focus. Oldest at top; the empty box stays at the top of the panel.

## Components

New under `src/components/reviewer/`. Do not reuse Curator `AppShell` / `SideNav`.
