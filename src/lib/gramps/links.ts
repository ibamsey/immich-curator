import "server-only";
import { familyIntegrationPool } from "@/lib/gramps/db";

export type PersonLink = {
  immichOwnerId: string;
  immichPersonId: string;
  grampsPersonHandle: string;
};

export type AssetMediaLink = {
  immichAssetId: string;
  grampsMediaHandle: string;
  relativePath: string;
};

function db() {
  return familyIntegrationPool();
}

export async function getPersonLink(
  ownerId: string,
  personId: string,
): Promise<PersonLink | null> {
  const res = await db().query<{
    immich_owner_id: string;
    immich_person_id: string;
    gramps_person_handle: string;
  }>(
    `SELECT immich_owner_id, immich_person_id, gramps_person_handle
     FROM person_links
     WHERE immich_owner_id = $1 AND immich_person_id = $2`,
    [ownerId, personId],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    immichOwnerId: row.immich_owner_id,
    immichPersonId: row.immich_person_id,
    grampsPersonHandle: row.gramps_person_handle,
  };
}

export async function listLinkedPersonIds(ownerId: string): Promise<string[]> {
  const res = await db().query<{ immich_person_id: string }>(
    `SELECT immich_person_id FROM person_links WHERE immich_owner_id = $1`,
    [ownerId],
  );
  return res.rows.map((row) => row.immich_person_id);
}

export async function getPersonLinkByHandle(
  handle: string,
): Promise<PersonLink | null> {
  const res = await db().query<{
    immich_owner_id: string;
    immich_person_id: string;
    gramps_person_handle: string;
  }>(
    `SELECT immich_owner_id, immich_person_id, gramps_person_handle
     FROM person_links WHERE gramps_person_handle = $1`,
    [handle],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    immichOwnerId: row.immich_owner_id,
    immichPersonId: row.immich_person_id,
    grampsPersonHandle: row.gramps_person_handle,
  };
}

export async function insertPersonLink(link: PersonLink): Promise<void> {
  await db().query(
    `INSERT INTO person_links (immich_owner_id, immich_person_id, gramps_person_handle)
     VALUES ($1, $2, $3)`,
    [link.immichOwnerId, link.immichPersonId, link.grampsPersonHandle],
  );
}

export async function deletePersonLink(
  ownerId: string,
  personId: string,
): Promise<void> {
  await db().query(
    `DELETE FROM person_links
     WHERE immich_owner_id = $1 AND immich_person_id = $2`,
    [ownerId, personId],
  );
}

export async function getAssetMediaLink(
  assetId: string,
): Promise<AssetMediaLink | null> {
  const res = await db().query<{
    immich_asset_id: string;
    gramps_media_handle: string;
    relative_path: string;
  }>(
    `SELECT immich_asset_id, gramps_media_handle, relative_path
     FROM asset_media_links WHERE immich_asset_id = $1`,
    [assetId],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    immichAssetId: row.immich_asset_id,
    grampsMediaHandle: row.gramps_media_handle,
    relativePath: row.relative_path,
  };
}

export async function insertAssetMediaLink(link: AssetMediaLink): Promise<void> {
  await db().query(
    `INSERT INTO asset_media_links (immich_asset_id, gramps_media_handle, relative_path)
     VALUES ($1, $2, $3)
     ON CONFLICT (immich_asset_id) DO NOTHING`,
    [link.immichAssetId, link.grampsMediaHandle, link.relativePath],
  );
}

export async function listAssetIdsByMediaHandles(
  handles: string[],
): Promise<string[]> {
  if (handles.length === 0) return [];
  const res = await db().query<{ immich_asset_id: string }>(
    `SELECT immich_asset_id FROM asset_media_links
     WHERE gramps_media_handle = ANY($1::text[])`,
    [handles],
  );
  return res.rows.map((row) => row.immich_asset_id);
}

export async function deleteAssetMediaLink(assetId: string): Promise<void> {
  await db().query(`DELETE FROM asset_media_links WHERE immich_asset_id = $1`, [
    assetId,
  ]);
}

export async function listPersonLinks(): Promise<PersonLink[]> {
  const res = await db().query<{
    immich_owner_id: string;
    immich_person_id: string;
    gramps_person_handle: string;
  }>(`SELECT immich_owner_id, immich_person_id, gramps_person_handle FROM person_links`);
  return res.rows.map((row) => ({
    immichOwnerId: row.immich_owner_id,
    immichPersonId: row.immich_person_id,
    grampsPersonHandle: row.gramps_person_handle,
  }));
}

export async function listAssetMediaLinks(): Promise<AssetMediaLink[]> {
  const res = await db().query<{
    immich_asset_id: string;
    gramps_media_handle: string;
    relative_path: string;
  }>(`SELECT immich_asset_id, gramps_media_handle, relative_path FROM asset_media_links`);
  return res.rows.map((row) => ({
    immichAssetId: row.immich_asset_id,
    grampsMediaHandle: row.gramps_media_handle,
    relativePath: row.relative_path,
  }));
}
