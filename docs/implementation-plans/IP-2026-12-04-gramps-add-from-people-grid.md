# IP-2026-12-04: Add a Gramps person from the people grid

**Traces to:** [G-US-001](../user-stories/gramps-integration/US-001-building-a-persons-record.md), [G-UC-002](../use-cases/gramps-integration/UC-002-create-gramps-person-from-immich-person.md), [G-DES-001](../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [D-DES-009](../designs/deduction/DES-009-names-and-transcription-conventions.md)

**Status:** Done.

## What changed

The people grid keeps the Gramps tree on a linked person. An unlinked person shows that tree with a plus. The plus creates the Gramps person through the existing `POST /api/gramps/people/from-immich` path and does not attach a photo.

The Immich name is written into Gramps fields:

- `(aka …)`, `(a.k.a. …)`, and `(a..ka …)` become the nickname. A role such as `aka lodger` stays out of the nickname.
- `(nee …)` sets gender to female (Gramps value 0), uses that surname as the birth name, and stores the surname before the bracket as a married name.
- Any `?` in the name refuses the create. The plus is not shown, and Create in Gramps on the person panel is disabled.

## Verification

- `npx vitest run src/lib/people/gramps-person-from-name.test.ts`
- People grid: linked people show the tree; addable people show the tree with a plus; names containing `?` show neither.
- `npm run lint` and `npm run build`, then restart `immich-curator`.
