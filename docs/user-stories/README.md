# User stories

Narrative requirements from the perspective of **Geoff** (domain expert) and **Ian** (technical curator) for **Curator**. Reviewer stories live in [reviewer/](./reviewer/). Gramps/Immich integration stories live in [gramps-integration/](./gramps-integration/) (`G-US-NNN`). Deduction stories live in [deduction/](./deduction/) (`D-US-NNN`). Those folders are not listed in the table below.

## Template

Create `US-NNN-slug.md`:

```markdown
# US-NNN: Title

## Narrative
(optional subtitle) End-to-end scenario in plain language.

## Stories
Deconstruction of the narrative above.
As a **role**, I want **goal**, so that **benefit**. (one or more)

## Acceptance criteria
- [ ] …

## Notes
Links to UC/DES/ADR when they exist
```

## Seed stories (from product intent)

| ID | Summary |
|----|---------|
| US-001 | Ian scans/uploads; Geoff describes + names faces in Immich; Ian tags/locations/fixes via shared album and sidecar-as-Geoff |
| US-002 | Ian creates new Geoff albums, moves assets from Poundsgate; shared with Ian; metadata and faces unchanged |
| [US-003](./US-003-people-unlink-face.md) | Unlink mistaken face assignments in People RHS |
| [US-004](./US-004-review-duplicate-photos.md) | Review Immich duplicate asset groups on `/duplicates` |
| [US-005](./US-005-edit-image-in-preview-modal.md) | Crop / rotate / tone in full-screen preview |
| [US-006](./US-006-find-person-from-cursor.md) | Find a person in Immich and Gramps from Cursor |

Add further **Curator** stories here. Do not list Reviewer stories in this index — use [reviewer/](./reviewer/). Do not list Gramps integration stories here — use [gramps-integration/](./gramps-integration/). Do not list Deduction stories here — use [deduction/](./deduction/).

