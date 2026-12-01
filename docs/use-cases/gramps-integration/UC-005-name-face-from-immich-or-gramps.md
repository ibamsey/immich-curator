# G-UC-005: Name an unknown face from Immich or Gramps

**Primary actor:** Ian (curator operator)  
**Supporting actors:** Immich (target library), Gramps  
**Channel:** immich-curator  
**Preconditions:**

- An Immich asset has an unknown face.
- People may exist in Immich, in Gramps, or in both. Gramps-only people have no link row ([G-UC-004](./UC-004-create-gramps-person-without-immich.md)).

## Main flow

1. Ian opens the photo and the unknown face name field.
2. Curator searches Immich people and Gramps people and shows one list. Each row shows whether an Immich record, a Gramps record, or both exist.
3. Ian selects the Gramps person who has no Immich person yet.
4. Curator creates an Immich person for that name, stores the link (Immich person id ↔ Gramps person handle), and writes the ids on the Gramps person.
5. Curator assigns the face to that Immich person.
6. Curator ensures a Gramps media object exists for the Immich asset (path reference only; no file copy) and attaches that media to the Gramps person.

## Alternate flows

- **Select an already-linked person:** Curator assigns the face and attaches the media. It does not create a second person in either system.
- **Select an Immich-only person:** Curator assigns the face. It does not create a Gramps person until Ian asks ([G-UC-002](./UC-002-create-gramps-person-from-immich-person.md)).
- **Unlinked pair of the same name:** The result set has exactly one unlinked Immich person and exactly one unlinked Gramps person with the same normalized name. The list shows one combined row with icons for both records and a broken link. Choosing it assigns the face to that Immich person, writes the link ([G-UC-007](./UC-007-link-existing-immich-and-gramps-people.md)), and attaches the photo. It creates nobody. **Keep separate** reveals the two rows, and choosing either follows the Gramps-only or Immich-only flow above. Two unlinked hits on one side stay as separate rows.

## Postconditions

- The face is assigned in Immich.
- The Gramps person Ian chose is linked and has this photo as media.
- The image bytes stay in the Immich library.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [G-DES-002](../../designs/gramps-integration/DES-002-media-reference-and-metadata.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
