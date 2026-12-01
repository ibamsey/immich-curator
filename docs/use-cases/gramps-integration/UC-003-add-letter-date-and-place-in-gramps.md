# G-UC-003: Add a letter, its date, and a place in Gramps

**Primary actor:** Ian  
**Supporting actors:** Gramps  
**Channel:** Gramps Web  
**Preconditions:**

- The related people already exist in Gramps ([G-UC-002](./UC-002-create-gramps-person-from-immich-person.md) for the person named from the photo).
- Ian has a scan of a letter that is not an Immich asset. The letter has a date and an address.

## Main flow

1. Ian opens Gramps media and uploads the letter scan into Gramps storage.
2. Ian sets the media date from the date written on the letter.
3. Ian creates a Place from the address.
4. Ian links the letter media to that place (and to the people the letter concerns, when he chooses to).

## Alternate flows

- **Letter later scanned into Immich:** Out of scope. This flow keeps the letter as Gramps-native media.

## Postconditions

- Gramps holds the letter file, its date, and a place link.
- Immich is unchanged. The letter is not a path-reference to the Immich library.

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)  
**Informs:** [G-DES-002](../../designs/gramps-integration/DES-002-media-reference-and-metadata.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)
