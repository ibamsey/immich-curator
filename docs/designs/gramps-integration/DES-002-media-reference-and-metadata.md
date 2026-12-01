# G-DES-002: Immich media by reference, Gramps-native media, metadata

**Traces to:** [G-UC-003](../../use-cases/gramps-integration/UC-003-add-letter-date-and-place-in-gramps.md), [G-UC-005](../../use-cases/gramps-integration/UC-005-name-face-from-immich-or-gramps.md), [G-UC-006](../../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md), [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)

## Goals / non-goals

**Goals**

- Gramps can show an Immich photo as media without a second copy of the file.
- Attaching a named face adds that asset to the Gramps person. Disconnecting the person link removes that attachment.
- A letter scan is uploaded into Gramps, dated there, and linked to a Place. It is not imported into Immich.

**Non-goals**

- Copying Immich originals into the Gramps media volume.
- Overwriting a Gramps media date or description from Immich on a later sync.
- Setting a genealogy date on an Immich-backed photo (not in G-US-001; the dated object is the letter).

## User interface

- Letter, date, place, and family relationship: Gramps Web, unchanged.
- Attach and detach of an Immich photo: curator, as part of face naming and disconnect ([G-DES-001](./DES-001-person-link-and-face-assign.md)).

## Server / data flow

**Immich-backed media**

- Paths and the read-only `immich/` mount versus writable `uploads/` are specified in [G-DES-003](./DES-003-family-postgres-and-gramps-api.md).
- `family_integration.asset_media_links` maps `immich_asset_id` → `gramps_media_handle` and the relative path.
- Curator creates the Gramps media object with that relative path (no upload bytes). It then adds or removes the person–media reference.
- If a date or description is already set on that Gramps media object, sync does not change them.

**Gramps-native media**

- The letter is a normal Gramps upload under `uploads/`. Layout: [G-DES-003](./DES-003-family-postgres-and-gramps-api.md).

## Open questions

- None for this story.
