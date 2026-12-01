# DES-009: Duplicate cards — descriptions, faces, and merge before delete

**Traces to:** [US-004](../user-stories/US-004-review-duplicate-photos.md), [UC-016](../use-cases/UC-016-browse-and-delete-duplicates.md)  
**Status:** Accepted

## Why

Immich duplicate groups on `/curator/duplicates` are usually two scans of the same print, not two identical files. The catalogue work (caption, named faces, pouch or place tags, album membership) often sits on only one of the files. The first version of the page showed a filename and a bin icon, then deleted that asset. Ian could not see which copy held the caption or the names, and a delete threw that work away.

The captions in this library are the EXIF description (`exifInfo.description`). `GET /api/duplicates` leaves `asset.description` empty and leaves `people` empty even when the asset has named faces. Faces come from `GET /api/faces?id=`. A card built only from the duplicate payload cannot show either.

Scan clocks differ on every pair (`localDateTime` / `dateTimeOriginal` are the time the file was scanned). Import tags (`import/…`, `{immich-go}/…`) name that scan session. Copying either onto the surviving file would replace one scan’s bookkeeping with the other’s and would make every delete look like a merge. They stay on the file that is removed.

## Goals

- Each copy shows its thumbnail with face boxes and names, the visible description, named and unnamed faces as text, catalogue tags, albums, favourite, and location when set.
- A line **Only on this copy** lists curated details that no other file in the group has, so the loss is visible before the click.
- One photo in the group is the **kept photo** (ring and the words “Kept photo”). It starts as Immich’s suggestion, or the first asset. **Keep this photo instead** on another card switches it.
- The other cards do not say “merge”. They list the details that will be copied onto the kept photo, then the button **Copy onto the kept photo, then delete this file**. When that list is empty, the card says nothing will be copied and the button is **Delete this file**.
- The group heading names the kept file. Confirm repeats both filenames and the same list. The server uses the kept id the card showed.

## What is curated

| Detail | Compared | Merge onto the kept photo |
|--------|----------|----------------------------|
| Description | `description`, else `exifInfo.description`, trimmed | Copy when the kept photo has none. When both differ, keep the longer text if one contains the other; otherwise join with a blank line. |
| Named faces | Person id with a non-empty name | If that person is already on the kept photo, do nothing. If an unnamed or unlinked face overlaps (IoU ≥ 0.35, boxes compared as percentages so scan sizes can differ), assign this person to that face. Otherwise create a manual face in the same relative position. Do not replace a different name already on the overlapping face. |
| Unnamed faces | Shown on the card (`P-` plus the last four characters of the person id, or Unnamed) | Not copied. A blank name is a cluster id, not a caption. |
| Catalogue tags | Tag path, excluding `import/` and `{immich-go}/` | Attach tags the kept photo does not have. |
| Albums | Album id | Add the kept photo to albums only the removed file is in (`PUT /api/assets/copy` with albums only). |
| Favourite | `isFavorite` | Set the kept photo favourite when the removed file is favourite. Never clear a favourite. |
| Location | Latitude and longitude together | Copy only when the kept photo has none. If both have different points, say so in the confirm dialog and leave the kept photo’s point. |
| Scan time, import tags | — | Not compared and not copied. |
| Sidecar, stack | — | Not copied. Immich’s asset-copy replaces an existing sidecar and can move stack membership. |

## User interface

One card per asset, wide enough to read a caption. The kept photo has the primary ring. The thumbnail is the whole print (`object-contain`) with face boxes and names always visible, so a face near the edge is not cropped off the square. Under the image: filename, description or **No description**, face names or **No faces**, catalogue tags, albums, favourite, location. Then **Only on this copy** when that list is non-empty, and “Immich suggests keeping this copy” when that is the suggestion. The kept card has no delete control. Every other card names what is copied onto the kept photo, then offers **Keep this photo instead** or the delete action above. Confirm is the shared `ConfirmDialog` (no `window.confirm`). The word “merge” is not used: it does not say which file survives.

## Server

`GET /api/immich/duplicates` returns each asset plus `faces`, `albums` (`id`, `name`), and pixel `width` / `height`. `getDuplicateGroups()` stays the raw Immich list for deduction; the page uses `getDuplicateGroupCards()`.

`POST /api/immich/duplicates` body `{ assetId, keepAssetId }` runs `discardDuplicateAsset`: both ids must be different assets in the same group. It builds the plan from those two, writes the curated fields onto `keepAssetId`, then deletes `assetId`. A failed delete after a successful copy reports that the kept photo was updated and the extra file is still there. Retry is safe: the plan is rebuilt from Immich, so steps that already landed are skipped.

The button label uses the same pure plan (`src/lib/duplicates/discard-plan.ts`) as the server. The server does not trust the client’s summary.

## Non-goals

- Merging unnamed person clusters ([UC-017](../use-cases/UC-017-reconcile-similar-person-names.md)).
- Editing the caption or faces on this page.
- Copying shared links.
