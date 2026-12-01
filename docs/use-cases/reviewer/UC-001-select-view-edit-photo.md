# R-UC-001: Select, view, and edit a photo in Reviewer

**Primary actor:** Library owner (example: Geoff)  
**Supporting actors:** Operator may also use Reviewer on LAN  
**Channel:** Reviewer SPA (`/reviewer`)  
**Preconditions:**

- Immich has at least one album with assets for the configured **target** library.
- Face detection has run on assets that should show people.
- Server holds the target API key ([ADR-0001](../../adr/0001-server-side-immich-api.md)); the browser does not.

## Main flow

1. Actor opens Reviewer (`/reviewer`, or host root which redirects there).
2. Actor chooses an album (default album pre-selected when configured).
3. Actor sees a large thumbnail grid and selects a photo.
4. Reviewer shows a large image with previous/next controls.
5. Alongside: description (click to edit, autosave on blur), people list, comments list with empty compose row.
6. Actor may:
   - Edit description (saved as target on the asset).
   - Hover or click a person name to highlight that face on the image, or hover or click a face to highlight the person in the list. Selecting a face zooms and centres it (about one fifth of the photo); deselecting returns to the full image.
   - Click Unknown (face or list) to name the face (search existing people or create).
   - Type a comment in the empty row and submit (saved as **target** album activity).
   - Zoom with the mouse wheel or two-finger pinch (iPad); drag to pan while zoomed.
   - Press left/right (side chevrons or keys) to the previous/next asset in the album; on a touch screen, swipe left/right when the photo is not zoomed.

## Alternate flows

- **No album selected / empty album:** Show a short explanation; no review page.
- **Asset not in an album:** Comments require `albumId`; if missing, show that comments need an album instead of a thread.
- **Unknown face already in edit:** Naming uses the shared person-assign field; merge/geometry tools stay in Curator.
- **Public access:** Unauthenticated requests to `reviewer.bamsey.uk` are sent to Google by nginx; LAN hosts skip that gate ([ADR-0006](../../adr/0006-gateway-auth-vs-immich-actor.md)).

## Postconditions

- Description and face names are stored on the target-owned Immich asset.
- New comments appear as the target user in Immich album activity.
- Curator Explore/People can read the same records.

**Traces to:** [R-US-001](../../user-stories/reviewer/US-001-geoff-reviews-photos.md)  
**Informs:** [R-DES-001](../../designs/reviewer/DES-001-reviewer-shell-and-review.md), [ADR-0005](../../adr/0005-two-spas-path-prefixes.md), [ADR-0006](../../adr/0006-gateway-auth-vs-immich-actor.md)
