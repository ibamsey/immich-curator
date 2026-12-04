# G-DES-001: Person link status and face assignment

**Traces to:** [G-UC-001](../../use-cases/gramps-integration/UC-001-show-person-link-status.md), [G-UC-002](../../use-cases/gramps-integration/UC-002-create-gramps-person-from-immich-person.md), [G-UC-004](../../use-cases/gramps-integration/UC-004-create-gramps-person-without-immich.md), [G-UC-005](../../use-cases/gramps-integration/UC-005-name-face-from-immich-or-gramps.md), [G-UC-006](../../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md), [G-UC-007](../../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md), [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md)

## Goals / non-goals

**Goals**

- Show linked vs not linked for an Immich person.
- Create a Gramps person from an unlinked Immich person and store both system ids.
- Link an existing Immich person to an existing unlinked Gramps person without creating either record.
- Leave Gramps-only people (David from the letter) with no Immich id until a face is named.
- One search list for an unknown face, covering Immich people and Gramps people, with icons for which records exist.
- Choosing a Gramps-only person creates the Immich person, the link, the face assignment, and the media attachment.
- When exactly one unlinked Immich person and one unlinked Gramps person share a normalized name, the face list offers one pair row that links those two records and assigns the face.
- Disconnect removes the link and that photo from the Gramps person. Neither person record is deleted.

**Non-goals**

- Family relationships and places (Gramps Web only; [G-UC-003](../../use-cases/gramps-integration/UC-003-add-letter-date-and-place-in-gramps.md), [G-UC-004](../../use-cases/gramps-integration/UC-004-create-gramps-person-without-immich.md)).
- Geoff naming faces in Immich or Reviewer.
- Attaching every historical photo of a person at link time.

## User interface

- The people grid shows a Gramps tree on a linked person. An unlinked person whose name can be added shows the same tree with a plus. Choosing it creates the Gramps person and the link ([G-UC-002](../../use-cases/gramps-integration/UC-002-create-gramps-person-from-immich-person.md)). A name containing `?` has neither the plus nor a new Gramps person.
- Person view in curator has a **Gramps** tab beside Photos and Linked faces. The tab shows whether the person is linked and how many of that person’s photos are attached in Gramps, including other media already on the Gramps person. **Link** searches existing Gramps people. **Create in Gramps** inserts a new one ([G-UC-007](../../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md), [G-UC-002](../../use-cases/gramps-integration/UC-002-create-gramps-person-from-immich-person.md)). Already-linked Gramps rows are visible and not selectable. One exact unlinked name match is offered before create. **Unlink** removes the person link and the Immich photos curator attached. **Add photos** and per-photo add or remove change media without creating or deleting either person.
- Unknown face name field: typeahead over both catalogues. Each hit shows a photo icon (Immich), a tree icon (Gramps), or both. An unlinked pair of the same normalized name is one row with a broken-link icon. **Keep separate** reveals the two rows.
- On a linked face: **Disconnect from Gramps**. Then **Create in Gramps** becomes available again for that Immich person ([G-UC-006](../../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md)).

## Server / data flow

Link rows live in `family_integration` ([ADR-0007](../../adr/0007-gramps-immich-integration.md)):

| Column | Meaning |
|--------|---------|
| `immich_owner_id` | Target library owner |
| `immich_person_id` | Immich person id |
| `gramps_person_handle` | Gramps person handle |

Curator writes the same pair onto the Gramps person (attribute). Reads for the badge and the search list join Immich people, Gramps people, and this table. Face assignment uses the existing Immich people API. Media attach uses [G-DES-002](./DES-002-media-reference-and-metadata.md).

Create-from-Immich ([G-UC-002](../../use-cases/gramps-integration/UC-002-create-gramps-person-from-immich-person.md)) inserts the Gramps person and one link row. It does not attach media unless Ian started from a face ([G-UC-005](../../use-cases/gramps-integration/UC-005-name-face-from-immich-or-gramps.md), [G-UC-006](../../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md)).

## Decisions

- **One link each way.** An Immich person id maps to at most one Gramps handle, and a Gramps handle maps to at most one Immich person id. Create is idempotent: if the link already exists, return it and do not create another Gramps person.
- **Attribute on the Gramps person.** Type string `Immich person ID`. Value `{immich_owner_id}:{immich_person_id}`. Cleared on disconnect. This is a cache of the link row; `family_integration` is the source of truth.
- **Disconnect leaves the Immich face assigned.** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md) then creates a new Gramps person from that same Immich person. Only the Gramps link and that photo’s Gramps media reference are removed. Neither person is deleted.
- **Name copied on create.** The Immich name is parsed into Gramps fields ([D-DES-009](../deduction/DES-009-names-and-transcription-conventions.md)). Given name and surname go on the primary name. `(aka …)`, `(a.k.a. …)`, and `(a..ka …)` go in the nickname. `(nee …)` sets gender to female, uses that surname as the birth name, and stores the other surname as a married name. A `?` anywhere in the name refuses the create. Ian can edit the record in Gramps afterwards. Curator does not write family relationships.
- **Search.** The unknown-face field queries Immich people and Gramps people on the server, then marks each hit Immich-only, Gramps-only, or both using the link table. A pair hit is emitted only when the result has exactly one unlinked Immich person and exactly one unlinked Gramps person with the same normalized name (trim, case-fold, collapsed whitespace). Picking a hit follows [G-UC-005](../../use-cases/gramps-integration/UC-005-name-face-from-immich-or-gramps.md). Linking two existing people follows [G-UC-007](../../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md) and refuses when either side is already linked.
- **Link does not copy a name.** Linking two existing people does not change either display name.
- **Who.** Immich calls use the curator **target** key ([ADR-0002](../../adr/0002-curator-operator-and-target.md)). The owner id stored on the link is that target user, read from Immich at runtime, not hard-coded.

## Open questions

- None for G-US-001.
