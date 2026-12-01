# ADR 0007: Gramps and Immich integration

- **Status:** Accepted
- **Date:** 2026-11-20
- **Deciders:** Ian (operator)
- **Related:** [ADR-0001](./0001-server-side-immich-api.md), [ADR-0002](./0002-curator-operator-and-target.md), [G-US-001](../user-stories/gramps-integration/US-001-building-a-persons-record.md)

## Context

Curator already edits the **target** Immich library (Geoff, via the target API key). Genealogy — people who may have no photo yet, family relationships, places, and documents such as letters — belongs in Gramps. [G-US-001](../user-stories/gramps-integration/US-001-building-a-persons-record.md) needs both, linked by system ids, with Immich photo files used as Gramps media and not copied.

The current Gramps install has no tree data worth keeping. GIS PostGIS and Immich’s own Postgres are unrelated and must not hold Gramps or link tables.

## Decision

1. **Curator owns the integration.** Linking, face search across both systems, and attach/detach of Immich-backed media are curator actions. Gramps Web remains the place for family relationships, places, and Gramps-native uploads (the letter).

2. **Family Postgres, not GIS and not Immich.** A Postgres service in the Gramps compose stack holds separate databases: Gramps Web users, the Gramps tree (SharedPostgreSQL; the empty SQLite tree is discarded), and `family_integration` for link rows. Curator talks to Gramps and Immich through their APIs and to `family_integration` only on the server.

3. **Link by ids.** A person link is target Immich owner id + Immich person id ↔ Gramps person handle. The same ids are stored on the Gramps person. A Gramps person may exist with no link ([G-UC-004](../use-cases/gramps-integration/UC-004-create-gramps-person-without-immich.md)). An Immich person may exist with no link until Ian creates or chooses a Gramps person.

4. **Immich photos are references.** A Gramps media object for an Immich asset stores a path under the read-only library mount. Bytes stay in the Immich library. Gramps-native media (the letter) is a normal Gramps upload and is not sent to Immich.

5. **Attach and detach follow the face in hand.** Naming a face attaches that asset to the Gramps person ([G-UC-005](../use-cases/gramps-integration/UC-005-name-face-from-immich-or-gramps.md)). Disconnecting the person link removes that photo from the Gramps person and does not delete either person ([G-UC-006](../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md)).

6. **Gramps holds media metadata it owns.** Dates and descriptions set in Gramps are not overwritten by a later sync. This story’s dated object is the letter, not the Immich photo.

## Consequences

### Positive

- One family database server, separate from GIS and from Immich upgrades.
- People can start in either system. Wrong links can be broken without deleting people.
- No second copy of Immich originals.

### Negative / trade-offs

- One more Postgres container on dartmoor, next to Gramps.
- Gramps must be recreated on Postgres before links exist (acceptable: empty tree).
- Bulk “every photo of this person” attach, and genealogy dates on Immich-backed photos, are not in G-US-001.

## References

- [G-US-001](../user-stories/gramps-integration/US-001-building-a-persons-record.md)
- [G-UC-001](../use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-006](../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md)
- [G-DES-001](../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [G-DES-002](../designs/gramps-integration/DES-002-media-reference-and-metadata.md), [G-DES-003](../designs/gramps-integration/DES-003-family-postgres-and-gramps-api.md)
