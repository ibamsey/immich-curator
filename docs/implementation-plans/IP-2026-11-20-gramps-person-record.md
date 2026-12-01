# IP-2026-11-20: Gramps person record (G-US-001)

**Traces to:** [G-US-001](../user-stories/gramps-integration/US-001-building-a-persons-record.md), [G-UC-001](../use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-006](../use-cases/gramps-integration/UC-006-unlink-and-recreate-gramps-person.md), [G-DES-001](../designs/gramps-integration/DES-001-person-link-and-face-assign.md)–[G-DES-003](../designs/gramps-integration/DES-003-family-postgres-and-gramps-api.md), [ADR-0007](../adr/0007-gramps-immich-integration.md)  
**Status:** Done (verified 2026-11-20). [ADR-0007](../adr/0007-gramps-immich-integration.md) is Accepted.

## What was built

Ian can see whether an Immich person is linked, create the Gramps person from that Immich person, and name a face from a merged Immich and Gramps list. Choosing a Gramps-only person creates the Immich person, the link, the face assignment, and a path-reference media object. Disconnect removes that photo from the Gramps person and the link row, and leaves both people and the Immich face. Letters, places, and family relationships stay in Gramps Web.

## Family Postgres

Service `family_postgres` (`postgres:16`) in `/home/ian/gramps-web/docker-compose.yml`, network `grampsweb_net`, published as `127.0.0.1:5433`. Init script `postgres/init/01-databases.sh` creates `gramps_web`, `gramps_tree`, and `family_integration`, plus roles `gramps_app` and `integration_app`. Password names are in `.env.example`. Real values are in `.env` (mode 600). Not GIS PostGIS. Not Immich Postgres.

Gramps users use `GRAMPSWEB_USER_DB_URI` against `gramps_web`. The tree uses `GRAMPSWEB_NEW_DB_BACKEND=sharedpostgresql`. The stock image does not include that backend, so `addons/SharedPostgreSQL` is mounted into the Gramps plugin directory. The addon stores rows in a database named `gramps` and keeps `settings.ini` in the `gramps_db` volume. The empty SQLite user volume was removed. The tree directory volume stays, without SQLite database files.

## Media

`GRAMPSWEB_MEDIA_BASE_DIR=/app/media` on both `grampsweb` and `grampsweb_celery`.

| Path | Backing |
|------|---------|
| `/app/media/uploads` | writable volume `gramps_uploads` |
| `/app/media/immich` | read-only bind of the target library directory |

A new Immich-backed media path is `immich/` plus the original path after the owner id. `desc` is the file stem only when the media object is created. A later attach does not change `date` or `desc`.

## Curator

Server-only. `FAMILY_INTEGRATION_DATABASE_URL` and `GRAMPS_API_TOKEN` (a Gramps sync token) are in `.env.local`. Routes return 503 if either is missing. The Gramps client calls `http://127.0.0.1:8080` with `Host: family.bamsey.uk` via Node’s HTTP client, because `fetch` strips `Host` and nginx would not select the family vhost.

SQL: `immich-curator/db/family_integration.sql`.

| Route | Behaviour |
|-------|-----------|
| `GET /api/gramps/links` | Link status for an Immich person |
| `POST /api/gramps/people/from-immich` | Idempotent create. Optional `assetId` also attaches that photo |
| `GET /api/gramps/people/search` | Merged list with `badges` `immich`, `gramps`, or `both` |
| `POST /api/gramps/faces/assign` | Gramps-only creates the Immich person then links, assigns, and attaches. Already linked assigns and attaches. Immich-only assigns the face |
| `POST /api/gramps/links/disconnect` | Drops this asset’s media reference and link rows. Does not unassign the Immich face or delete either person |

The person panel shows Linked or Create in Gramps (no asset). The face field searches both catalogues. A linked face can Disconnect for the current asset, and after that can create the Gramps person with that asset attached.

## Verification

Checked on 2026-11-20, then the probe people, media objects, and link rows were removed so the tree is empty again:

- Family Postgres healthy. Immich and `gis_postgis` unchanged. `https://family.bamsey.uk/` returns 200. Metadata `type` is `sharedpostgresql`.
- Unlinked person, one create, repeat create returns the same handle and does not attach a photo.
- Gramps-only search hit; choosing it creates the Immich person, link, face assignment, and `immich/...` path. The file is not copied.
- An already-linked person assigns and attaches without a new Gramps person. An Immich-only person assigns the face and stays unlinked.
- Disconnect removes the media link row and the person link, leaves both people, and leaves the face assigned.
- Create from that face with `assetId` attaches the existing media object to the new person only. A description set before re-attach is unchanged.
- A write under `immich/` fails. A file under `uploads/` is readable as Gramps media.
- `npm run lint` still reports existing project issues. `npm run build` succeeds. `systemctl --user restart immich-curator` leaves the service active.

## Out of scope

Genealogy dates on Immich-backed photos, Reviewer face naming, attaching every historical asset on link, pushing metadata back to Immich, and places or families in curator.
