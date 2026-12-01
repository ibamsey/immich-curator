import "server-only";
import { getAsset, getCurrentUser } from "@/lib/immich/assets";
import { assignFaceToPerson, nameUnassignedFace } from "@/lib/immich/faces";
import { createPerson, deletePerson, searchPeopleByName } from "@/lib/immich/people";
import type { ImmichPerson } from "@/lib/immich/types";
import { personDisplayName as immichPersonLabel } from "@/lib/people/anonymous-person-label";
import {
  attachMediaHandle,
  createObject,
  deletePerson as deleteGrampsPerson,
  findMediaByPath,
  detachMediaHandle,
  getPerson as getGrampsPerson,
  mediaRefHandle,
  personDisplayName,
  searchPeople,
  setImmichAttribute,
  type GrampsRecord,
} from "@/lib/gramps/client";
import { parsePersonName } from "@/lib/people/parse-person-name";
import {
  deleteAssetMediaLink,
  deletePersonLink,
  getAssetMediaLink,
  listAssetIdsByMediaHandles,
  getPersonLink,
  getPersonLinkByHandle,
  listLinkedPersonIds,
  insertAssetMediaLink,
  insertPersonLink,
} from "@/lib/gramps/links";

export type LinkStatus = {
  linked: boolean;
  grampsHandle: string | null;
};

export type PersonGrampsStatus = {
  linked: boolean;
  grampsHandle: string | null;
  grampsName: string | null;
  grampsId: string | null;
  attachedAssetIds: string[];
  grampsMediaCount: number;
};

export type CatalogueBadge = "immich" | "gramps" | "both" | "unlinked-pair";

export type CatalogueHit = {
  displayName: string;
  immichPersonId?: string;
  grampsHandle?: string;
  grampsId?: string;
  badges: CatalogueBadge;
};

export class LinkConflictError extends Error {
  readonly status = 409;
  constructor(message = "One of these people is already linked") {
    super(message);
    this.name = "LinkConflictError";
  }
}

export function normalizePersonName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function fileStem(path: string): string {
  const base = path.split("/").pop() ?? path;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

export function grampsMediaPath(ownerId: string, originalPath: string): string {
  const marker = `/library/${ownerId}/`;
  const index = originalPath.indexOf(marker);
  if (index < 0) {
    throw new Error("Asset path is not in the target library");
  }
  return `immich/${originalPath.slice(index + marker.length)}`;
}

async function ownerId(): Promise<string> {
  const user = await getCurrentUser();
  return user.id;
}

export async function linkedPersonIds(): Promise<string[]> {
  return listLinkedPersonIds(await ownerId());
}

export async function linkStatus(immichPersonId: string): Promise<LinkStatus> {
  const link = await getPersonLink(await ownerId(), immichPersonId);
  return {
    linked: link != null,
    grampsHandle: link?.grampsPersonHandle ?? null,
  };
}

function mediaHandles(person: GrampsRecord): string[] {
  const list = Array.isArray(person.media_list) ? person.media_list : [];
  return list
    .map((ref) => mediaRefHandle(ref))
    .filter((handle): handle is string => Boolean(handle));
}

export async function personGrampsStatus(
  immichPersonId: string,
): Promise<PersonGrampsStatus> {
  const owner = await ownerId();
  const link = await getPersonLink(owner, immichPersonId);
  if (!link) {
    return {
      linked: false,
      grampsHandle: null,
      grampsName: null,
      attachedAssetIds: [],
      grampsMediaCount: 0,
      grampsId: null,
    };
  }
  const person = await getGrampsPerson(link.grampsPersonHandle);
  const handles = mediaHandles(person);
  return {
    linked: true,
    grampsHandle: link.grampsPersonHandle,
    grampsName: personDisplayName(person),
    attachedAssetIds: await listAssetIdsByMediaHandles(handles),
    grampsMediaCount: handles.length,
    grampsId: typeof person.gramps_id === "string" ? person.gramps_id : null,
  };
}

export async function attachPersonMedia(input: {
  immichPersonId: string;
  assetIds: string[];
}): Promise<void> {
  const owner = await ownerId();
  const link = await getPersonLink(owner, input.immichPersonId);
  if (!link) throw new Error("This person is not linked to Gramps");
  for (const assetId of input.assetIds) {
    await attachAsset(link.grampsPersonHandle, assetId);
  }
}

export async function detachPersonMedia(input: {
  immichPersonId: string;
  assetId: string;
}): Promise<void> {
  const owner = await ownerId();
  const link = await getPersonLink(owner, input.immichPersonId);
  if (!link) throw new Error("This person is not linked to Gramps");
  const media = await getAssetMediaLink(input.assetId);
  if (!media) return;
  await detachMediaHandle(link.grampsPersonHandle, media.grampsMediaHandle);
  await deleteAssetMediaLink(input.assetId);
}

export async function unlinkPerson(immichPersonId: string): Promise<void> {
  const owner = await ownerId();
  const link = await getPersonLink(owner, immichPersonId);
  if (!link) return;
  const person = await getGrampsPerson(link.grampsPersonHandle);
  const assetIds = await listAssetIdsByMediaHandles(mediaHandles(person));
  for (const assetId of assetIds) {
    const media = await getAssetMediaLink(assetId);
    if (!media) continue;
    await detachMediaHandle(link.grampsPersonHandle, media.grampsMediaHandle);
    await deleteAssetMediaLink(assetId);
  }
  await setImmichAttribute(link.grampsPersonHandle, owner, null);
  await deletePersonLink(owner, immichPersonId);
}

async function ensureMedia(assetId: string): Promise<{ handle: string; path: string }> {
  const existing = await getAssetMediaLink(assetId);
  if (existing) {
    return { handle: existing.grampsMediaHandle, path: existing.relativePath };
  }
  const asset = await getAsset(assetId);
  const owner = await ownerId();
  if (!asset.originalPath) throw new Error("Asset has no original path");
  const path = grampsMediaPath(owner, asset.originalPath);
  const reused = await findMediaByPath(path);
  if (reused?.handle) {
    await insertAssetMediaLink({
      immichAssetId: assetId,
      grampsMediaHandle: reused.handle,
      relativePath: path,
    });
    return { handle: reused.handle, path };
  }
  const created = await createObject({
    _class: "Media",
    path,
    mime: asset.originalMimeType ?? "application/octet-stream",
    desc: fileStem(path),
  });
  const handle = created.handle;
  if (!handle) throw new Error("Gramps did not return a media handle");
  await insertAssetMediaLink({
    immichAssetId: assetId,
    grampsMediaHandle: handle,
    relativePath: path,
  });
  return { handle, path };
}

async function attachAsset(personHandle: string, assetId: string): Promise<void> {
  const media = await ensureMedia(assetId);
  await attachMediaHandle(personHandle, media.handle);
}

function personBody(name: string): GrampsRecord {
  const parsed = parsePersonName(name);
  const first =
    parsed.given.join(" ") ||
    parsed.alternates[0] ||
    "";
  const surname = parsed.maidenName || parsed.surname || "";
  return {
    _class: "Person",
    primary_name: {
      _class: "Name",
      first_name: first,
      surname_list: surname ? [{ _class: "Surname", surname }] : [],
    },
  };
}

export async function createFromImmich(input: {
  immichPersonId: string;
  name: string;
  assetId?: string;
}): Promise<LinkStatus> {
  const owner = await ownerId();
  const existing = await getPersonLink(owner, input.immichPersonId);
  if (existing) {
    if (input.assetId) await attachAsset(existing.grampsPersonHandle, input.assetId);
    return { linked: true, grampsHandle: existing.grampsPersonHandle };
  }

  const created = await createObject(personBody(input.name));
  const handle = created.handle;
  if (!handle) throw new Error("Gramps did not return a person handle");

  try {
    await insertPersonLink({
      immichOwnerId: owner,
      immichPersonId: input.immichPersonId,
      grampsPersonHandle: handle,
    });
  } catch (error) {
    await deleteGrampsPerson(handle).catch(() => undefined);
    throw error;
  }

  try {
    await setImmichAttribute(handle, owner, input.immichPersonId);
    if (input.assetId) await attachAsset(handle, input.assetId);
  } catch (error) {
    await deletePersonLink(owner, input.immichPersonId).catch(() => undefined);
    await deleteGrampsPerson(handle).catch(() => undefined);
    throw error;
  }

  return { linked: true, grampsHandle: handle };
}

export async function linkExisting(input: {
  immichPersonId: string;
  grampsHandle: string;
  assetId?: string;
}): Promise<LinkStatus> {
  const owner = await ownerId();
  const byPerson = await getPersonLink(owner, input.immichPersonId);
  const byHandle = await getPersonLinkByHandle(input.grampsHandle);
  if (byPerson || byHandle) throw new LinkConflictError();

  await insertPersonLink({
    immichOwnerId: owner,
    immichPersonId: input.immichPersonId,
    grampsPersonHandle: input.grampsHandle,
  });
  try {
    await setImmichAttribute(input.grampsHandle, owner, input.immichPersonId);
    if (input.assetId) await attachAsset(input.grampsHandle, input.assetId);
  } catch (error) {
    await deletePersonLink(owner, input.immichPersonId).catch(() => undefined);
    throw error;
  }
  return { linked: true, grampsHandle: input.grampsHandle };
}

export async function searchCatalogue(name: string): Promise<CatalogueHit[]> {
  const owner = await ownerId();
  const [immichPeople, grampsPeople] = await Promise.all([
    searchPeopleByName(name, true),
    searchPeople(name).catch(() => []),
  ]);
  const byKey = new Map<string, CatalogueHit>();

  for (const person of immichPeople) {
    const link = await getPersonLink(owner, person.id);
    byKey.set(person.id, {
      displayName: immichPersonLabel(person),
      immichPersonId: person.id,
      grampsHandle: link?.grampsPersonHandle,
      badges: link ? "both" : "immich",
    });
  }

  for (const person of grampsPeople) {
    const link = await getPersonLinkByHandle(person.handle);
    if (link && link.immichOwnerId === owner) {
      const current = byKey.get(link.immichPersonId);
      if (current) {
        current.grampsHandle = person.handle;
        current.grampsId = person.grampsId || current.grampsId;
        current.badges = "both";
        if (!current.displayName) current.displayName = person.displayName;
      } else {
        byKey.set(link.immichPersonId, {
          displayName: person.displayName,
          immichPersonId: link.immichPersonId,
          grampsHandle: person.handle,
          grampsId: person.grampsId || undefined,
          badges: "both",
        });
      }
      continue;
    }
    byKey.set(`gramps:${person.handle}`, {
      displayName: person.displayName,
      grampsHandle: person.handle,
      grampsId: person.grampsId || undefined,
      badges: "gramps",
    });
  }

  for (const hit of byKey.values()) {
    if (!hit.grampsHandle || hit.grampsId) continue;
    const person = await getGrampsPerson(hit.grampsHandle).catch(() => null);
    if (typeof person?.gramps_id === "string" && person.gramps_id) {
      hit.grampsId = person.gramps_id;
    }
  }

  const hits = [...byKey.values()];
  const groups = new Map<string, CatalogueHit[]>();
  for (const hit of hits) {
    if (hit.badges !== "immich" && hit.badges !== "gramps") continue;
    const key = normalizePersonName(hit.displayName);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(hit);
    groups.set(key, group);
  }
  const paired = new Set<CatalogueHit>();
  const pairs: CatalogueHit[] = [];
  for (const group of groups.values()) {
    const immich = group.filter((hit) => hit.badges === "immich");
    const gramps = group.filter((hit) => hit.badges === "gramps");
    if (immich.length !== 1 || gramps.length !== 1) continue;
    const left = immich[0];
    const right = gramps[0];
    paired.add(left);
    paired.add(right);
    pairs.push({
      displayName: left.displayName,
      immichPersonId: left.immichPersonId,
      grampsHandle: right.grampsHandle,
      grampsId: right.grampsId,
      badges: "unlinked-pair",
    });
  }
  return [...pairs, ...hits.filter((hit) => !paired.has(hit))];
}

export async function assignFace(input: {
  faceId: string;
  assetId: string;
  immichPersonId?: string;
  grampsHandle?: string;
  name?: string;
}): Promise<ImmichPerson> {
  const owner = await ownerId();

  if (input.grampsHandle && input.immichPersonId) {
    const byPerson = await getPersonLink(owner, input.immichPersonId);
    const byHandle = await getPersonLinkByHandle(input.grampsHandle);
    const already =
      byPerson?.grampsPersonHandle === input.grampsHandle &&
      byHandle?.immichPersonId === input.immichPersonId;
    if (!already) {
      await linkExisting({
        immichPersonId: input.immichPersonId,
        grampsHandle: input.grampsHandle,
        assetId: input.assetId,
      });
    } else {
      await attachAsset(input.grampsHandle, input.assetId);
    }
    return assignFaceToPerson(input.faceId, input.immichPersonId);
  }

  if (input.grampsHandle && !input.immichPersonId) {
    const grampsPerson = await getGrampsPerson(input.grampsHandle);
    const display = personDisplayName(grampsPerson);
    const created = await createPerson(display);
    try {
      await insertPersonLink({
        immichOwnerId: owner,
        immichPersonId: created.id,
        grampsPersonHandle: input.grampsHandle,
      });
      await setImmichAttribute(input.grampsHandle, owner, created.id);
      const person = await assignFaceToPerson(input.faceId, created.id);
      await attachAsset(input.grampsHandle, input.assetId);
      return person;
    } catch (error) {
      await deletePersonLink(owner, created.id).catch(() => undefined);
      await deletePerson(created.id).catch(() => undefined);
      throw error;
    }
  }

  if (input.immichPersonId) {
    const person = await assignFaceToPerson(input.faceId, input.immichPersonId);
    const link = await getPersonLink(owner, input.immichPersonId);
    if (link) await attachAsset(link.grampsPersonHandle, input.assetId);
    return person;
  }

  if (!input.name?.trim()) throw new Error("A person or a name is required");
  return nameUnassignedFace(input.faceId, input.name.trim());
}

export async function disconnect(input: {
  immichPersonId: string;
  assetId: string;
}): Promise<void> {
  const owner = await ownerId();
  const link = await getPersonLink(owner, input.immichPersonId);
  if (!link) return;
  const media = await getAssetMediaLink(input.assetId);
  if (media) {
    await detachMediaHandle(link.grampsPersonHandle, media.grampsMediaHandle);
    await deleteAssetMediaLink(input.assetId);
  }
  await setImmichAttribute(link.grampsPersonHandle, owner, null);
  await deletePersonLink(owner, input.immichPersonId);
}
