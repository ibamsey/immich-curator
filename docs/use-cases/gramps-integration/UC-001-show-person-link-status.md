# G-UC-001: Show whether an Immich person is linked to Gramps

**Primary actor:** Ian (curator operator)  
**Supporting actors:** Immich (target library), Gramps  
**Channel:** immich-curator  
**Preconditions:**

- Curator is configured for the target library ([ADR-0002](../../adr/0002-curator-operator-and-target.md)).
- At least one Immich person exists. Zero or more Gramps people exist.
- A link store records Immich person id ↔ Gramps person handle when a link has been made ([ADR-0007](../../adr/0007-gramps-immich-integration.md)).

## Main flow

1. Ian opens a person in curator (from People, or from a face on a photo).
2. Curator reads the link store for that Immich person id.
3. Curator shows linked or not linked. A linked person shows that a Gramps record exists.

## Alternate flows

- **No Gramps yet:** Every Immich person shows not linked. Ian can still create the Gramps person ([G-UC-002](./UC-002-create-gramps-person-from-immich-person.md)).

## Postconditions

- No person, link, or media record is created or changed.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
