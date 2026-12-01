# G-UC-004: Create a Gramps person and relationship with no Immich link

**Primary actor:** Ian  
**Supporting actors:** Gramps  
**Channel:** Gramps Web  
**Preconditions:**

- A person already exists in Gramps (the sibling identified from the photo and letter).
- The new person (David) is known from the letter only. No Immich person exists for him yet.

## Main flow

1. Ian creates a person in Gramps.
2. Ian uses Gramps family functions to record the relationship (in the story: brother).
3. Curator and Immich are not called. The new person has no Immich id.

## Alternate flows

- **Photo of this person arrives later:** Ian names the face from the Gramps person ([G-UC-005](./UC-005-name-face-from-immich-or-gramps.md)).

## Postconditions

- Gramps has the new person and the relationship.
- The link store has no row for this Gramps person.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
