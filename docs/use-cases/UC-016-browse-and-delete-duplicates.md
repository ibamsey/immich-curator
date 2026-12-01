# UC-016: Browse and delete suspected duplicate assets

**Primary actor:** Ian (curator operator)  
**Supporting actors:** Immich API (target key)  
**Channel:** immich-curator **`/duplicates`** (side nav — **not** People → Duplicates tab)  
**Preconditions:**

- Curator environment configured ([UC-012](./UC-012-configure-curator-identity.md)).
- Immich exposes duplicate detection; curator can call `GET /api/duplicates`, read faces and albums, update the kept asset, and delete assets the target key is allowed to delete.

## Main flow

1. Ian opens **Duplicates** in the side nav.
2. System loads duplicate **asset** groups from Immich and, for each asset, its faces and albums.
3. Each copy is a card: thumbnail with face boxes and names, filename, description (EXIF description when the asset description is empty) or **No description**, face names or **No faces**, catalogue tags, albums, favourite, and location when set. A line **Only on this copy** lists curated details no other file in the group has.
4. The group names one **kept photo** (Immich’s suggestion, or the first asset). Ian can switch it with **Keep this photo instead**. That card has no delete control.
5. On each other copy the card states what will happen:
   - If that copy has curated details the kept photo lacks, it lists them (“Copied onto the kept photo before this file is deleted”) and the button is **Copy onto the kept photo, then delete this file**.
   - If it does not, the card says nothing will be copied and the button is **Delete this file**.
6. System shows a warning dialog that names both files and repeats that list. Import tags (`import/…`, `{immich-go}/…`) and the scan clock are not listed and are not copied.
7. On confirm, curator recomputes the plan for the chosen kept photo and the file being removed. When the list is non-empty it writes the kept photo (description, tags, face assign or manual face, favourite, location, album membership), then deletes the other file. A straight delete only removes the asset.
8. UI removes that asset from the group; if fewer than two assets remain, the group row disappears.

## Alternate flows

- **No groups:** Empty state when Immich reports no duplicates.
- **Descriptions differ and both are non-empty:** The kept text stays if it already contains the other. Otherwise the longer text replaces it when one contains the other, or the two are joined with a blank line.
- **Named face only on the removed file:** Assign that person to an overlapping unnamed or unlinked face on the kept photo (IoU ≥ 0.35). If none overlaps, create a manual face in the same relative position. Do not replace a different name. If the face cannot be placed, copy any other details and leave the file in place.
- **Locations differ and both are set:** Dialog says the kept photo’s location stays. The removed point is not written.
- **Permission or Immich failure:** Inline error. If metadata was copied and the delete then failed, the error says so and the asset remains.

## Postconditions

- The removed asset is deleted in Immich, except when a named face could not be placed.
- The kept asset holds the curated details that were only on the removed asset. Its scan time, import tags, sidecar, and stack are unchanged.

**Traces to:** [US-004](../user-stories/US-004-review-duplicate-photos.md)  
**Informs:** [DES-009](../designs/DES-009-duplicate-metadata-merge.md), [ADR-0001](../adr/0001-server-side-immich-api.md)

**Distinct from:** [UC-017](./UC-017-reconcile-similar-person-names.md) (person **name** clusters on `/people?tab=duplicates`).
