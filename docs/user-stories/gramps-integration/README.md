# Gramps integration user stories

Narrative requirements for linking **Immich** (the curator target’s library) and **Gramps** so a person’s record can span both. Curator stories stay in [../](../README.md). Reviewer stories stay in [../reviewer/](../reviewer/).

## Template

Create `US-NNN-slug.md` with title ID **`G-US-NNN`**:

```markdown
# G-US-NNN: Title

## Narrative
End-to-end scenario in plain language.

## Stories
As a **role**, I want **goal**, so that **benefit**.

## Acceptance criteria
- [ ] …

## Notes
Links to G-UC / G-DES / ADR
```

IDs use the `G-US-` prefix so they never collide with Curator `US-001` or Reviewer `R-US-001`.

## Index

| ID | Summary |
|----|---------|
| [G-US-001](./US-001-building-a-persons-record.md) | Building out a person’s record |

Add further Gramps integration stories here only — never in the Curator [user-stories](../README.md) index.

## Next

Use cases: [G-UC-001](../../use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-007](../../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md). Designs: [gramps-integration designs](../../designs/gramps-integration/). Decision: [ADR-0007](../../adr/0007-gramps-immich-integration.md).
