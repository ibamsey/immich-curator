# G-DES-003: Family Postgres, Gramps API, and media paths

**Traces to:** [G-US-001](../../user-stories/gramps-integration/US-001-building-a-persons-record.md), [G-UC-001](../../use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-006](../../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md), [ADR-0007](../../adr/0007-gramps-immich-integration.md)

Infrastructure decisions that [G-DES-001](./DES-001-person-link-and-face-assign.md) and [G-DES-002](./DES-002-media-reference-and-metadata.md) rely on. A build plan should follow this file rather than invent a layout.

## Goals / non-goals

**Goals**

- One new Postgres **server** next to Gramps, not a database on GIS PostGIS or on Immich’s Postgres.
- Empty Gramps SQLite discarded; users, tree, and link rows on that server in **separate databases**.
- Curator is the only writer of link rows and of Immich-backed Gramps media objects. The browser never sees Gramps or database credentials ([ADR-0001](../../adr/0001-server-side-immich-api.md)).

**Non-goals**

- Migrating an existing tree (there is nothing to keep).
- A full catalog of every target-library file in Gramps Media. The mount can see the whole target library; G-US-001 creates a Gramps media object only for the asset being attached.
- Sharing a schema with Immich or GIS.

## Postgres

Service in the Gramps compose file, on the Gramps network, not published beyond what curator on the host needs.

| Database | Contents | Writer |
|----------|----------|--------|
| `gramps_web` | Gramps Web users, tokens, tree registry (`GRAMPSWEB_USER_DB_URI`) | Gramps |
| `gramps_tree` | Family tree via SharedPostgreSQL (`NEW_DB_BACKEND=sharedpostgresql`, host = this service) | Gramps |
| `family_integration` | Link tables below | Curator server only |

`person_links`: `immich_owner_id`, `immich_person_id`, `gramps_person_handle`. Unique on `(immich_owner_id, immich_person_id)` and unique on `gramps_person_handle`.

`asset_media_links`: `immich_asset_id`, `gramps_media_handle`, `relative_path`. Unique on `immich_asset_id`.

Passwords live in the Gramps `.env` (host only). Curator `.env.local` gets a URL for `family_integration` only.

## Gramps API

Curator calls Gramps on the server. From dartmoor that is nginx on the host with `Host: family.bamsey.uk` (the public hostname is behind Cloudflare and rejects non-browser API clients). Credentials are a Gramps access token or a local password in curator env, never `NEXT_PUBLIC_`.

| Action | Call |
|--------|------|
| Create person or media | `POST /api/objects/` with `_class` `Person` or `Media` |
| Read or update a person (attribute, media list) | `GET` / `PUT /api/people/{handle}` |
| Search people | Gramps search plus Immich people search, merged in curator |

Person attribute: type `Immich person ID`, value `{owner_id}:{person_id}` ([G-DES-001](./DES-001-person-link-and-face-assign.md)).

Media object for an Immich asset: `path` as below, `mime` from the file, `desc` defaulting to the file stem **only on create**. A later attach must not change `date` or `desc` if they are already set.

## Media paths

`MEDIA_BASE_DIR` is `/app/media`.

| Subdirectory | Backing | Gramps `path` prefix |
|--------------|---------|----------------------|
| `uploads/` | writable named volume | `uploads/...` (letter and other Gramps-native files) |
| `immich/` | read-only bind of the target user’s Immich library folder | `immich/YYYY/MM/DD/file.jpg` |

The bind source is the target owner’s directory under `/mnt/backup-drive/immich-library/library/`. The owner id comes from Immich `/api/users/me` for the target key. Immich `originalPath` looks like `/data/library/<owner-id>/YYYY/MM/DD/file.jpg`; the Gramps path is `immich/` plus the part after the owner id.

Both `grampsweb` and `grampsweb_celery` get the same mounts. A write under `immich/` must fail.

## Open questions

- None for G-US-001. The build plan should turn this layout into compose and curator tasks, not reopen PostGIS, Immich’s database, or a second copy of the files.
