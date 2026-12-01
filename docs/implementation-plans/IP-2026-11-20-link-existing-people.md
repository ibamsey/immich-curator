# IP-2026-11-20: Link existing Immich and Gramps people

**Traces to:** [G-US-001](../user-stories/gramps-integration/US-001-building-a-persons-record.md), [G-UC-005](../use-cases/gramps-integration/UC-005-name-face-from-immich-or-gramps.md), [G-UC-007](../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md), [G-DES-001](../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [ADR-0007](../adr/0007-gramps-immich-integration.md)  
**Status:** Done

## Goal

Ian can link an Immich person to a Gramps person who already exists. An unknown face of an unlinked same-name pair assigns the existing Immich person, writes the link, and attaches the photo.

## Tasks

1. `POST /api/gramps/people/link` writes the link row and the Gramps attribute. Optional `assetId` attaches that photo. 409 if either side is already linked. Attribute failure deletes the new link row.
2. Search emits one `unlinked-pair` hit only when the result has exactly one unlinked Immich person and one unlinked Gramps person with the same normalized name.
3. Face assign with both ids links those people, assigns the face, and attaches media. It creates nobody.
4. Person panel: **Link to Gramps** and **Create in Gramps**, plus a one-match nudge. Face field: pair row, **Keep separate**, photo and tree icons.

## Verification

- [x] Unlinked Immich person with one same-name Gramps person: the panel offers that match. Linking inserts one link row and does not create a person or a media row. Repeating returns 409.
- [x] Linking a Gramps person who already has a link is refused.
- [x] Unknown-face search for that shared name shows one pair row, not two. Choosing it assigns the face to the existing Immich person, links the existing Gramps person, and attaches the photo. Person counts in both systems stay the same.
- [x] **Keep separate**, then choosing the Gramps-only row, still creates a new Immich person.
- [x] Two unlinked Immich people with the same name stay as separate rows.
- [x] `npm run build` and `systemctl --user restart immich-curator`. Probe people and link rows removed.

## Out of scope

Fuzzy name matching, merging two Immich people, and attaching every historical photo at link time.
