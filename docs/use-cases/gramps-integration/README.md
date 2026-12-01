# Gramps integration use cases

Structured behaviour for Immich ↔ Gramps linking, derived from [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md). Curator use cases stay in [../](../README.md).

## Template

```markdown
# G-UC-NNN: Title

**Primary actor:** …  
**Supporting actors:** …  
**Channel:** immich-curator | Gramps Web | Immich  
**Preconditions:** …  

## Main flow
1. …

## Alternate flows
- …

## Postconditions
- …

**Traces to:** G-US-NNN  
**Informs:** G-DES-NNN, ADR-0007
```

## Index

| ID | Title | Channel |
|----|-------|---------|
| [G-UC-001](./UC-001-show-person-link-status.md) | Show whether an Immich person is linked to Gramps | immich-curator |
| [G-UC-002](./UC-002-create-gramps-person-from-immich-person.md) | Create a Gramps person from an unlinked Immich person | immich-curator |
| [G-UC-003](./UC-003-add-letter-date-and-place-in-gramps.md) | Add a letter, its date, and a place in Gramps | Gramps Web |
| [G-UC-004](./UC-004-create-gramps-person-without-immich.md) | Create a Gramps person and relationship with no Immich link | Gramps Web |
| [G-UC-005](./UC-005-name-face-from-immich-or-gramps.md) | Name an unknown face from Immich or Gramps | immich-curator |
| [G-UC-006](./UC-006-unlink-and-recreate-gramps-person.md) | Unlink a wrong person and create the correct Gramps person | immich-curator |
| [G-UC-007](./UC-007-link-existing-immich-and-gramps-people.md) | Link an existing Immich person to an existing Gramps person | immich-curator |
