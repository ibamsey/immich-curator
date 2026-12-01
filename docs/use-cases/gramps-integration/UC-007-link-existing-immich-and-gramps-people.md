# G-UC-007: Link an existing Immich person to an existing Gramps person

**Primary actor:** Ian (curator operator)  
**Supporting actors:** Immich (target library), Gramps  
**Channel:** immich-curator  
**Preconditions:**

- An Immich person has no link row ([G-UC-001](./UC-001-show-person-link-status.md)).
- A Gramps person exists and has no link row ([G-UC-004](./UC-004-create-gramps-person-without-immich.md)).

## Main flow

1. Ian opens the unlinked Immich person in curator.
2. Curator offers **Link to Gramps** and **Create in Gramps**.
3. If exactly one unlinked Gramps person has the same normalized name (trim, case-fold, collapsed whitespace), curator offers that person before create.
4. Ian searches Gramps people and selects an unlinked Gramps person. Already-linked Gramps people are visible and not selectable.
5. Curator writes one link row (`immich_owner_id`, `immich_person_id`, `gramps_person_handle`) and the `Immich person ID` attribute on that Gramps person.
6. Curator does not create a person in either system. It does not attach media, because no photo is in hand.

## Alternate flows

- **Either side already linked:** Curator refuses the link and leaves both records unchanged.
- **Attribute write fails:** Curator deletes the link row it just inserted.
- **Started from a face:** The same link is written, the face is assigned to the existing Immich person, and that photo is attached ([G-UC-005](./UC-005-name-face-from-immich-or-gramps.md)).
- **Create instead:** Ian chooses **Create in Gramps** ([G-UC-002](./UC-002-create-gramps-person-from-immich-person.md)).

## Postconditions

- The Immich person and the chosen Gramps person share one link.
- No new person record exists in either system.
- No media row is added unless a face was in hand.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
