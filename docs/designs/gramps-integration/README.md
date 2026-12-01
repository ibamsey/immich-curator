# Gramps integration designs

Data model, sync rules, and UI boundaries for Immich ↔ Gramps, written from [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md) and [G-UC-001](../../use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-007](../../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md). The decision record is [ADR-0007](../../adr/0007-gramps-immich-integration.md).

## Template

```markdown
# G-DES-NNN: Title

**Traces to:** G-UC-NNN, G-US-NNN

## Goals / non-goals

## User interface

## Server / data flow

## Open questions
```

## Index

| ID | Title | Status |
|----|-------|--------|
| [G-DES-001](./DES-001-person-link-and-face-assign.md) | Person link status and face assignment | Draft |
| [G-DES-002](./DES-002-media-reference-and-metadata.md) | Immich media by reference; Gramps-native media; metadata | Draft |
| [G-DES-003](./DES-003-family-postgres-and-gramps-api.md) | Family Postgres, Gramps API, media paths | Draft |
