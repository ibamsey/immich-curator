# G-UC-006: Unlink a wrong person and create the correct Gramps person

**Primary actor:** Ian (curator operator)  
**Supporting actors:** Immich (target library), Gramps  
**Channel:** immich-curator  
**Preconditions:**

- An Immich person is linked to a Gramps person, and the current photo is attached to that Gramps person ([G-UC-005](./UC-005-name-face-from-immich-or-gramps.md)).
- Ian has decided the photo is a different person (the other David).

## Main flow

1. Ian opens the photo and uses the link control to disconnect the Immich person from the Gramps person.
2. Curator removes the link row and clears the Immich ids on that Gramps person.
3. Curator removes this photo’s media reference from that Gramps person. It does not delete the Gramps person, the Immich person, or the file.
4. Ian asks curator to create a new Gramps person from the Immich person.
5. Curator creates the Gramps person, stores a new link, and attaches the photo’s media to the new Gramps person (path reference only).

## Alternate flows

- **Unlink only:** Ian stops after step 3. The Immich person stays unlinked until a later link.

## Postconditions

- The first Gramps person no longer has this photo and no longer points at this Immich person.
- A new Gramps person exists, linked to the Immich person, with this photo attached.
- The image bytes stay in the Immich library.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [G-DES-002](../../designs/gramps-integration/DES-002-media-reference-and-metadata.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
