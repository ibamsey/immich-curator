import "server-only";
import { DEFAULT_SCAN_DPI } from "@/lib/assets/compute-context";
import { pixelsToMm } from "@/lib/assets/physical-size";
import { getAllAlbums, getAlbumAssets } from "@/lib/immich/albums";
import { getFacesForAssets } from "@/lib/immich/faces";
import { immichJson } from "@/lib/immich/client";
import { getAllPeople } from "@/lib/immich/people";
import { isProvenanceTag, tagPath } from "@/lib/immich/tag-policy";
import type { ImmichAsset, ImmichSearchAssetsResponse } from "@/lib/immich/types";
import {
  listGrampsRecords,
  personDisplayName,
  type GrampsRecord,
} from "@/lib/gramps/client";
import { listAssetMediaLinks, listPersonLinks } from "@/lib/gramps/links";
import { parsePersonName } from "@/lib/people/parse-person-name";
import {
  eventTypeName,
  givenAndSurname,
  personSex,
  placeName,
  recordHandle,
  yearFromUnknown,
} from "@/lib/deduction/gramps-parse";
import type {
  AssetState,
  DeductionSnapshot,
  IndexedAsset,
  IndexedEvent,
  IndexedFace,
  IndexedFamily,
  IndexedImmichPerson,
  IndexedTreePerson,
} from "@/lib/deduction/types";

let snapshot: DeductionSnapshot | null = null;
let building: Promise<DeductionSnapshot> | null = null;

export async function getSnapshot(refresh = false): Promise<DeductionSnapshot> {
  if (!refresh && snapshot) return snapshot;
  if (building) return building;
  building = buildSnapshot()
    .then((built) => {
      snapshot = built;
      building = null;
      return built;
    })
    .catch((error) => {
      building = null;
      throw error;
    });
  return building;
}

async function buildSnapshot(): Promise<DeductionSnapshot> {
  const [assets, people, albums, personLinks, mediaLinks] = await Promise.all([
    listAllAssets(),
    getAllPeople(),
    getAllAlbums().catch(() => []),
    listPersonLinks().catch(() => []),
    listAssetMediaLinks().catch(() => []),
  ]);
  const treePeopleRaw = await listGrampsSafe("/api/people/");
  const familiesRaw = await listGrampsSafe("/api/families/");
  const eventsRaw = await listGrampsSafe("/api/events/");
  const placesRaw = await listGrampsSafe("/api/places/");
  const placeTitles = new Map<string, string>();
  for (const place of placesRaw) {
    if (!place.handle) continue;
    const title =
      (typeof place.title === "string" && place.title.trim()) ||
      placeName(place.place_name) ||
      placeName(place.name) ||
      place.handle;
    placeTitles.set(place.handle, title);
  }

  const albumAssetIds = new Map<string, string[]>();
  const assetAlbumIds = new Map<string, string[]>();
  await Promise.all(
    albums.map(async (album) => {
      try {
        const members = await getAlbumAssets(album.id);
        const ids = members.map((asset) => asset.id);
        albumAssetIds.set(album.id, ids);
        for (const id of ids) {
          const current = assetAlbumIds.get(id) ?? [];
          current.push(album.id);
          assetAlbumIds.set(id, current);
        }
      } catch {
        albumAssetIds.set(album.id, []);
      }
    }),
  );

  const facesByAsset = await getFacesForAssets(assets.map((asset) => asset.id));
  const faces = new Map<string, IndexedFace>();
  const faceCountByPerson = new Map<string, number>();

  for (const asset of assets) {
    for (const face of facesByAsset[asset.id] ?? []) {
      const personId = face.person?.id ?? null;
      const personName = face.person?.name?.trim() || null;
      const widthPx = Math.abs((face.boundingBoxX2 ?? 0) - (face.boundingBoxX1 ?? 0));
      faces.set(face.id, {
        faceId: face.id,
        assetId: asset.id,
        personId,
        personName,
        unnamedCluster: Boolean(personId && !personName),
        source: face.sourceType === "manual" ? "manual" : "ml",
        box: {
          x1: face.boundingBoxX1,
          y1: face.boundingBoxY1,
          x2: face.boundingBoxX2,
          y2: face.boundingBoxY2,
        },
        imageWidth: face.imageWidth,
        imageHeight: face.imageHeight,
        widthPx,
      });
      if (personId) {
        faceCountByPerson.set(personId, (faceCountByPerson.get(personId) ?? 0) + 1);
      }
    }
  }

  const events = new Map<string, IndexedEvent>();
  for (const event of eventsRaw) {
    if (!event.handle) continue;
    const participants: string[] = [];
    const backlinks = event.backlinks as { person?: unknown } | undefined;
    if (Array.isArray(backlinks?.person)) {
      for (const item of backlinks.person) {
        const handle = recordHandle(item);
        if (handle) participants.push(handle);
      }
    }
    events.set(event.handle, {
      handle: event.handle,
      type: eventTypeName(event),
      year: yearFromUnknown(event.date),
      place: resolvePlace(event.place ?? event.place_name, placeTitles),
      participantHandles: participants,
    });
  }

  const treePeople = new Map<string, IndexedTreePerson>();
  const treeByGrampsId = new Map<string, string>();
  for (const person of treePeopleRaw) {
    if (!person.handle) continue;
    const names = givenAndSurname(person);
    const eventHandles = Array.isArray(person.event_ref_list)
      ? person.event_ref_list
          .map((ref) => recordHandle(ref))
          .filter((handle): handle is string => Boolean(handle))
      : [];
    let birthYear: number | null = null;
    let deathYear: number | null = null;
    const placeNames: string[] = [];
    for (const handle of eventHandles) {
      const event = events.get(handle);
      if (!event) continue;
      if (event.place) placeNames.push(event.place);
      const type = event.type.toLowerCase();
      if (type.includes("birth") && event.year != null) birthYear = event.year;
      if (type.includes("death") && event.year != null) deathYear = event.year;
      if (!event.participantHandles.includes(person.handle)) {
        event.participantHandles.push(person.handle);
      }
    }
    const familyHandles = Array.isArray(person.family_list)
      ? person.family_list
          .map((ref) => recordHandle(ref))
          .filter((handle): handle is string => Boolean(handle))
      : [];
    const parentFamilyHandles = Array.isArray(person.parent_family_list)
      ? person.parent_family_list
          .map((ref) => recordHandle(ref))
          .filter((handle): handle is string => Boolean(handle))
      : [];
    const indexed: IndexedTreePerson = {
      handle: person.handle,
      grampsId: typeof person.gramps_id === "string" ? person.gramps_id : "",
      displayName: names.displayName || personDisplayName(person),
      given: names.given,
      surname: names.surname,
      otherSurnames: names.otherSurnames,
      sex: personSex(person),
      birthYear,
      deathYear,
      private: Boolean(person.private),
      placeNames: [...new Set(placeNames)],
      familyHandles,
      parentFamilyHandles,
      eventHandles,
    };
    treePeople.set(person.handle, indexed);
    if (indexed.grampsId) treeByGrampsId.set(indexed.grampsId, person.handle);
  }

  const families = new Map<string, IndexedFamily>();
  for (const family of familiesRaw) {
    if (!family.handle) continue;
    const childHandles = Array.isArray(family.child_ref_list)
      ? family.child_ref_list
          .map((ref) => recordHandle(ref))
          .filter((handle): handle is string => Boolean(handle))
      : [];
    const fatherHandle = recordHandle(family.father_handle) ?? recordHandle(family.father);
    const motherHandle = recordHandle(family.mother_handle) ?? recordHandle(family.mother);
    let marriageYear: number | null = null;
    let marriagePlace: string | null = null;
    const eventRefs = Array.isArray(family.event_ref_list) ? family.event_ref_list : [];
    for (const ref of eventRefs) {
      const handle = recordHandle(ref);
      if (!handle) continue;
      const event = events.get(handle);
      if (!event) continue;
      if (event.type.toLowerCase().includes("marriage")) {
        marriageYear = event.year;
        marriagePlace = event.place;
      }
    }
    families.set(family.handle, {
      handle: family.handle,
      fatherHandle,
      motherHandle,
      childHandles,
      marriageYear,
      marriagePlace,
    });
  }

  const linksByImmich = new Map<string, { handle: string; grampsId: string }>();
  const linksByHandle = new Map<string, string>();
  for (const link of personLinks) {
    const tree = treePeople.get(link.grampsPersonHandle);
    linksByImmich.set(link.immichPersonId, {
      handle: link.grampsPersonHandle,
      grampsId: tree?.grampsId ?? "",
    });
    linksByHandle.set(link.grampsPersonHandle, link.immichPersonId);
  }

  const immichPeople = new Map<string, IndexedImmichPerson>();
  for (const person of people) {
    const named = Boolean(person.name?.trim());
    const link = linksByImmich.get(person.id);
    immichPeople.set(person.id, {
      id: person.id,
      name: person.name?.trim() ?? "",
      parsed: parsePersonName(person.name ?? ""),
      named,
      isHidden: Boolean(person.isHidden),
      birthDate: person.birthDate,
      faceCount: faceCountByPerson.get(person.id) ?? 0,
      treeHandle: link?.handle ?? null,
      treeGrampsId: link?.grampsId ?? null,
    });
  }

  const sessions = new Map<string, IndexedAsset[]>();
  const indexedAssets = new Map<string, IndexedAsset>();
  for (const asset of assets) {
    const tags = (asset.tags ?? [])
      .map((tag) => tagPath(tag))
      .filter((value) => !isProvenanceTag(value));
    const faceIds = (facesByAsset[asset.id] ?? []).map((face) => face.id);
    const widthPx =
      asset.exifInfo?.exifImageWidth ??
      asset.exifInfo?.imageWidth ??
      null;
    const heightPx =
      asset.exifInfo?.exifImageHeight ??
      asset.exifInfo?.imageHeight ??
      null;
    const dpi = DEFAULT_SCAN_DPI;
    const indexed: IndexedAsset = {
      assetId: asset.id,
      fileName: asset.originalFileName,
      description: asset.description?.trim() || asset.exifInfo?.description?.trim() || "",
      tags,
      albumIds: assetAlbumIds.get(asset.id) ?? [],
      widthPx,
      heightPx,
      printWidthMm: widthPx ? pixelsToMm(widthPx, dpi) : null,
      printHeightMm: heightPx ? pixelsToMm(heightPx, dpi) : null,
      fileCreatedAt: asset.fileCreatedAt,
      scanSession: sessionKey(asset.fileCreatedAt),
      scanPosition: 0,
      faceIds,
      state: assetState(faceIds, faces),
    };
    indexedAssets.set(asset.id, indexed);
    const group = sessions.get(indexed.scanSession) ?? [];
    group.push(indexed);
    sessions.set(indexed.scanSession, group);
  }
  for (const group of sessions.values()) {
    group.sort((a, b) => a.fileName.localeCompare(b.fileName));
    group.forEach((asset, index) => {
      asset.scanPosition = index;
    });
  }

  const assetMedia = new Map<string, { handle: string; path: string }>();
  for (const link of mediaLinks) {
    assetMedia.set(link.immichAssetId, {
      handle: link.grampsMediaHandle,
      path: link.relativePath,
    });
  }

  return {
    indexedAt: new Date().toISOString(),
    assets: indexedAssets,
    faces,
    immichPeople,
    treePeople,
    treeByGrampsId,
    families,
    events,
    linksByImmich,
    linksByHandle,
    assetMedia,
    albumAssetIds,
  };
}

function assetState(faceIds: string[], faces: Map<string, IndexedFace>): AssetState {
  if (faceIds.length === 0) return "no-faces";
  let named = 0;
  for (const id of faceIds) {
    const face = faces.get(id);
    if (face?.personName) named += 1;
  }
  if (named === 0) return "none-named";
  if (named === faceIds.length) return "all-named";
  return "partly-named";
}

function resolvePlace(value: unknown, titles: Map<string, string>): string | null {
  const handle = recordHandle(value);
  if (handle && titles.has(handle)) return titles.get(handle) ?? null;
  const named = placeName(value);
  if (named && titles.has(named)) return titles.get(named) ?? named;
  return named;
}

function sessionKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  date.setMinutes(Math.floor(date.getMinutes() / 15) * 15, 0, 0);
  date.setSeconds(0, 0);
  return date.toISOString();
}

async function listGrampsSafe(path: string): Promise<GrampsRecord[]> {
  try {
    const rows = await listGrampsRecords(path);
    if (rows.length > 0) return rows;
  } catch (error) {
    console.error(`Gramps ${path} failed`, error instanceof Error ? error.message : error);
  }
  try {
    return await listGrampsRecords(path);
  } catch (error) {
    console.error(`Gramps ${path} retry failed`, error instanceof Error ? error.message : error);
    return [];
  }
}

async function listAllAssets(): Promise<ImmichAsset[]> {
  const items: ImmichAsset[] = [];
  const size = 500;
  for (let page = 1; page <= 20; page += 1) {
    const data = await immichJson<ImmichSearchAssetsResponse>("/api/search/metadata", {
      method: "POST",
      body: JSON.stringify({ page, size, withExif: true, withPeople: true }),
    });
    items.push(...data.assets.items);
    if (data.assets.items.length < size) break;
  }
  return items;
}
