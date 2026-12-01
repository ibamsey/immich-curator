# G-UC-002: Create a Gramps person from an unlinked Immich person

**Primary actor:** Ian (curator operator)  
**Supporting actors:** Immich (target library), Gramps  
**Channel:** immich-curator  
**Preconditions:**

- An Immich person exists and is not linked ([G-UC-001](./UC-001-show-person-link-status.md)).
- Ian has identified who the person is (in the story: from a letter).

## Main flow

1. Ian chooses to link the Immich person to Gramps by creating a new Gramps person.
2. Curator creates the Gramps person (name taken from the Immich person unless Ian edits it first).
3. Curator stores the link: Immich owner id + Immich person id ↔ Gramps person handle.
4. Curator writes the same ids onto the Gramps person so the link is visible in Gramps.
5. The Immich person now shows as linked.

## Alternate flows

- **Already linked:** Curator does not create a second Gramps person. Ian sees the existing link.

## Postconditions

- One new Gramps person exists, linked to that Immich person.
- No photo file is copied. Media attachment of the current photo is [G-UC-005](./UC-005-name-face-from-immich-or-gramps.md) or [G-UC-006](./UC-006-unlink-and-recreate-gramps-person.md) when a face is in hand; this flow only creates the person link.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
