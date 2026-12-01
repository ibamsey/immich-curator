import { getAsset } from "@/lib/immich/assets";
import { immichJson } from "@/lib/immich/client";
import { getDuplicateGroups } from "@/lib/immich/duplicates";
import type { ImmichPeopleResponse } from "@/lib/immich/types";
import { getAssetMediaLink } from "@/lib/gramps/links";
import { getRelation } from "@/lib/gramps/client";
import { matchParsedNames } from "@/lib/people/match-person-name";
import { parsePersonName } from "@/lib/people/parse-person-name";
import { listAnalyses, listTranscriptions } from "@/lib/deduction/cache";
import { deductionContext, withIndexedAt } from "@/lib/deduction/context";
import { unknownFaceValue } from "@/lib/deduction/unknown-faces";
import { ageInWindow, ageOverlaps, aliveInWindow, weightedCooccurrence } from "@/lib/deduction/tree-logic";
import type {
  DeductionSnapshot,
  IndexedAsset,
  IndexedFamily,
  IndexedTreePerson,
} from "@/lib/deduction/types";

export async function searchAssets(input: {
  text?: string;
  smartQuery?: string;
  similarToAssetId?: string;
  personIds?: string[];
  tagValues?: string[];
  albumIds?: string[];
  faceCount?: { min?: number; max?: number };
  state?: IndexedAsset["state"];
  printSizeMm?: { width: number; height: number; tolerance?: number };
  container?: string;
  window?: { from: number; to: number };
  hasDescription?: boolean;
  missingAnalysis?: string;
  limit?: number;
  refresh?: boolean;
  ignoreScope?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh, ignoreScope: input.ignoreScope });
  let ids = [...ctx.selection.assetIds];
  if (input.text) {
    const needle = input.text.toLowerCase();
    ids = ids.filter((id) => ctx.snapshot.assets.get(id)?.description.toLowerCase().includes(needle));
  }
  if (input.personIds?.length) {
    ids = ids.filter((id) => {
      const asset = ctx.snapshot.assets.get(id);
      if (!asset) return false;
      return asset.faceIds.some((faceId) => {
        const face = ctx.snapshot.faces.get(faceId);
        return face?.personId && input.personIds!.includes(face.personId);
      });
    });
  }
  if (input.tagValues?.length) {
    ids = ids.filter((id) => {
      const tags = ctx.snapshot.assets.get(id)?.tags ?? [];
      return input.tagValues!.some((tag) => tags.includes(tag));
    });
  }
  if (input.albumIds?.length) {
    ids = ids.filter((id) => {
      const albums = ctx.snapshot.assets.get(id)?.albumIds ?? [];
      return input.albumIds!.some((albumId) => albums.includes(albumId));
    });
  }
  if (input.faceCount) {
    ids = ids.filter((id) => {
      const n = ctx.snapshot.assets.get(id)?.faceIds.length ?? 0;
      if (input.faceCount?.min != null && n < input.faceCount.min) return false;
      if (input.faceCount?.max != null && n > input.faceCount.max) return false;
      return true;
    });
  }
  if (input.state) ids = ids.filter((id) => ctx.snapshot.assets.get(id)?.state === input.state);
  if (input.hasDescription != null) {
    ids = ids.filter((id) => Boolean(ctx.snapshot.assets.get(id)?.description) === input.hasDescription);
  }
  if (input.container) {
    ids = ids.filter((id) => ctx.snapshot.assets.get(id)?.tags.some((tag) => tag.includes(input.container!)));
  }
  if (input.printSizeMm) {
    const tol = input.printSizeMm.tolerance ?? 2;
    ids = ids.filter((id) => {
      const asset = ctx.snapshot.assets.get(id);
      if (asset?.printWidthMm == null || asset.printHeightMm == null) return false;
      return (
        Math.abs(asset.printWidthMm - input.printSizeMm!.width) <= tol &&
        Math.abs(asset.printHeightMm - input.printSizeMm!.height) <= tol
      );
    });
  }
  if (input.smartQuery || input.similarToAssetId) {
    try {
      const body: Record<string, unknown> = { size: 100 };
      if (input.smartQuery) body.query = input.smartQuery;
      if (input.similarToAssetId) body.queryAssetId = input.similarToAssetId;
      const data = await immichJson<{ assets?: { items?: Array<{ id: string }> } }>(
        "/api/search/smart",
        { method: "POST", body: JSON.stringify(body) },
      );
      const smartIds = new Set((data.assets?.items ?? []).map((item) => item.id));
      ids = ids.filter((id) => smartIds.has(id));
    } catch {
      /* keep filtered ids */
    }
  }
  const limit = Math.min(input.limit ?? 20, 100);
  const items = ids.slice(0, limit).map((id) => summariseAsset(ctx.snapshot, id));
  return withIndexedAt(ctx, { items, total: ids.length });
}

function summariseAsset(snapshot: DeductionSnapshot, assetId: string) {
  const asset = snapshot.assets.get(assetId);
  if (!asset) return { assetId };
  const namedPeople = asset.faceIds
    .map((id) => snapshot.faces.get(id)?.personName)
    .filter((name): name is string => Boolean(name));
  return {
    assetId,
    fileName: asset.fileName,
    descriptionSnippet: asset.description.slice(0, 180),
    faces: {
      total: asset.faceIds.length,
      named: namedPeople.length,
      cluster: asset.faceIds.filter((id) => snapshot.faces.get(id)?.unnamedCluster).length,
      isolated: asset.faceIds.filter((id) => {
        const face = snapshot.faces.get(id);
        return face && !face.personId;
      }).length,
    },
    namedPeople: [...new Set(namedPeople)],
    printSizeMm:
      asset.printWidthMm != null && asset.printHeightMm != null
        ? { width: Math.round(asset.printWidthMm * 10) / 10, height: Math.round(asset.printHeightMm * 10) / 10 }
        : null,
    container: asset.tags.find((tag) => tag.includes("pouch") || tag.includes("bag")) ?? null,
    tags: asset.tags,
    state: asset.state,
  };
}

export async function getAssetDossier(assetId: string, refresh = false) {
  const ctx = await deductionContext({ refresh });
  const indexed = ctx.snapshot.assets.get(assetId);
  const live = await getAsset(assetId);
  const faces = (indexed?.faceIds ?? []).map((faceId, index) => {
    const face = ctx.snapshot.faces.get(faceId);
    const person = face?.personId ? ctx.snapshot.immichPeople.get(face.personId) : null;
    return {
      faceId,
      number: index + 1,
      box: face?.box,
      widthPx: face?.widthPx,
      source: face?.source,
      person: person
        ? { id: person.id, name: person.name, treeLink: person.treeGrampsId }
        : null,
    };
  });
  faces.sort((a, b) => (a.box?.x1 ?? 0) - (b.box?.x1 ?? 0));
  faces.forEach((face, index) => {
    face.number = index + 1;
  });
  const analyses = await listAnalyses(assetId).catch(() => []);
  const gramps = await getAssetMediaLink(assetId).catch(() => null);
  const sessionMates = [...ctx.snapshot.assets.values()]
    .filter((asset) => asset.scanSession === indexed?.scanSession)
    .sort((a, b) => a.scanPosition - b.scanPosition);
  const position = indexed?.scanPosition ?? 0;
  return withIndexedAt(ctx, {
    asset: {
      assetId,
      fileName: live.originalFileName,
      description: live.description ?? indexed?.description ?? "",
      pixelSize: { width: indexed?.widthPx, height: indexed?.heightPx },
      printSizeMm: {
        width: indexed?.printWidthMm,
        height: indexed?.printHeightMm,
        assumedDpi: 600,
      },
      tags: indexed?.tags ?? [],
      albums: indexed?.albumIds ?? [],
    },
    provenance: {
      container: indexed?.tags.find((tag) => tag.includes("pouch") || tag.includes("bag")) ?? null,
      scanSession: indexed?.scanSession,
      position,
      previous: sessionMates[position - 1]?.assetId ?? null,
      next: sessionMates[position + 1]?.assetId ?? null,
    },
    faces,
    analyses,
    gramps,
  });
}

export async function listUnknownFaces(input: {
  kind?: "cluster" | "isolated" | "both";
  minFaceWidthPx?: number;
  maxFacesInAsset?: number;
  withKnownCompanions?: boolean;
  limit?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const kind = input.kind ?? "both";
  const minWidth = input.minFaceWidthPx ?? 40;
  const maxFaces = input.maxFacesInAsset ?? 12;
  const items = [];
  for (const faceId of ctx.selection.faceIds) {
    const face = ctx.snapshot.faces.get(faceId);
    if (!face || face.personName) continue;
    const isCluster = face.unnamedCluster;
    if (kind === "cluster" && !isCluster) continue;
    if (kind === "isolated" && isCluster) continue;
    if (face.widthPx < minWidth) continue;
    const asset = ctx.snapshot.assets.get(face.assetId);
    if (!asset || asset.faceIds.length > maxFaces) continue;
    const companions = asset.faceIds
      .map((id) => ctx.snapshot.faces.get(id))
      .filter((other) => other?.personName)
      .map((other) => ({ personId: other!.personId, name: other!.personName }));
    if (input.withKnownCompanions && companions.length === 0) continue;
    items.push({
      kind: isCluster ? "cluster" : "isolated",
      faceId: face.faceId,
      clusterId: isCluster ? face.personId : null,
      faceCount: isCluster && face.personId
        ? ctx.snapshot.immichPeople.get(face.personId)?.faceCount ?? 1
        : 1,
      assets: [face.assetId],
      bestFace: { faceId: face.faceId, assetId: face.assetId, widthPx: face.widthPx },
      companions,
      value: unknownFaceValue(ctx.snapshot, face),
    });
  }
  items.sort((a, b) => b.value - a.value);
  const limit = Math.min(input.limit ?? 20, 100);
  return withIndexedAt(ctx, { items: items.slice(0, limit), total: items.length });
}

export async function rankPeopleForFace(input: {
  faceId?: string;
  clusterId?: string;
  among?: string[];
  limit?: number;
  excludePeopleInSameAsset?: boolean;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const faceId = input.faceId;
  const clusterId = input.clusterId;
  if (!faceId && !clusterId) throw new Error("Provide faceId or clusterId");
  if (faceId) {
    const face = ctx.snapshot.faces.get(faceId);
    if (!face) throw new Error("Unknown face");
    if (face.source === "manual") {
      throw new Error("Refusing to rank a manual face; it has no embedding");
    }
  }
  const limit = Math.min(input.limit ?? 10, 100);
  const params = new URLSearchParams({
    page: "1",
    size: "500",
    withHidden: "true",
  });
  if (faceId) params.set("closestAssetId", faceId);
  if (clusterId) params.set("closestPersonId", clusterId);
  const data = await immichJson<ImmichPeopleResponse>(`/api/people?${params.toString()}`);
  const sameAssetPeople = new Set<string>();
  if (faceId && (input.excludePeopleInSameAsset ?? true)) {
    const face = ctx.snapshot.faces.get(faceId);
    const asset = face ? ctx.snapshot.assets.get(face.assetId) : null;
    for (const otherId of asset?.faceIds ?? []) {
      const other = ctx.snapshot.faces.get(otherId);
      if (other?.personId && other.personId !== face?.personId) {
        sameAssetPeople.add(other.personId);
      }
    }
  }
  const among = input.among ? new Set(input.among) : null;
  const ranked = [];
  let rankAmongAll = 0;
  for (const person of data.people) {
    rankAmongAll += 1;
    if (among && !among.has(person.id)) continue;
    if (sameAssetPeople.has(person.id)) continue;
    const indexed = ctx.snapshot.immichPeople.get(person.id);
    ranked.push({
      rank: ranked.length + 1,
      rankAmongAll,
      personId: person.id,
      name: person.name,
      namedFaces: indexed?.faceCount ?? 0,
      treeLink: indexed?.treeGrampsId
        ? {
            grampsId: indexed.treeGrampsId,
            birthYear: indexed.treeHandle
              ? ctx.snapshot.treePeople.get(indexed.treeHandle)?.birthYear
              : null,
            deathYear: indexed.treeHandle
              ? ctx.snapshot.treePeople.get(indexed.treeHandle)?.deathYear
              : null,
          }
        : null,
      inSameAsset: sameAssetPeople.has(person.id),
    });
    if (ranked.length >= limit) break;
  }
  return withIndexedAt(ctx, {
    ranked,
    of: data.people.length,
    caveats: [
      "Immich returns order, not distance.",
      "Each person is represented by one feature face.",
    ],
  });
}

export async function getPersonDossier(input: {
  immichPersonId?: string;
  grampsId?: string;
  include?: string[];
  atYear?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  let immich = input.immichPersonId
    ? ctx.snapshot.immichPeople.get(input.immichPersonId)
    : null;
  let tree: IndexedTreePerson | undefined;
  if (input.grampsId) {
    const handle = ctx.snapshot.treeByGrampsId.get(input.grampsId) ?? input.grampsId;
    tree = ctx.snapshot.treePeople.get(handle);
  }
  if (immich?.treeHandle) tree = tree ?? ctx.snapshot.treePeople.get(immich.treeHandle);
  if (!immich && tree) {
    const immichId = ctx.snapshot.linksByHandle.get(tree.handle);
    if (immichId) immich = ctx.snapshot.immichPeople.get(immichId) ?? null;
  }
  if (!immich && !tree) throw new Error("Person not found");
  const include = new Set(input.include ?? ["family", "photos", "names"]);
  const family = tree && include.has("family") ? familyView(ctx.snapshot, tree, input.atYear) : null;
  const photos = immich
    ? [...ctx.snapshot.faces.values()].filter((face) => face.personId === immich!.id)
    : [];
  const companions = include.has("companions") && immich
    ? companionCounts(ctx.snapshot, immich.id).slice(0, 15)
    : [];
  return withIndexedAt(ctx, {
    identity: {
      immich: immich ? { id: immich.id, name: immich.name, parsed: immich.parsed } : null,
      tree: tree
        ? { handle: tree.handle, grampsId: tree.grampsId, name: tree.displayName }
        : null,
      link: immich && tree ? "linked" : immich ? "immich-only" : "gramps-only",
    },
    vital: tree
      ? {
          sex: tree.sex,
          birthYear: tree.birthYear,
          deathYear: tree.deathYear,
          ageAtYear: input.atYear != null && tree.birthYear != null ? input.atYear - tree.birthYear : null,
        }
      : { birthDate: immich?.birthDate ?? null },
    family,
    photos: { count: photos.length, assetIds: [...new Set(photos.map((face) => face.assetId))].slice(0, 40) },
    companions,
    names: include.has("names")
      ? {
          immich: immich?.parsed ?? null,
          treeGiven: tree?.given ?? [],
          treeSurname: tree?.surname ?? null,
        }
      : null,
    correspondence: { written: 0, received: 0, mentioned: 0 },
  });
}

function familyView(snapshot: DeductionSnapshot, person: IndexedTreePerson, atYear?: number) {
  const family =
    person.familyHandles
      .map((handle) => snapshot.families.get(handle))
      .find((item): item is IndexedFamily => Boolean(item)) ??
    person.parentFamilyHandles
      .map((handle) => snapshot.families.get(handle))
      .find((item): item is IndexedFamily => Boolean(item));
  if (!family) return { familyId: null, father: null, mother: null, marriage: null, children: [] };
  return describeFamily(snapshot, family, atYear);
}

function describeFamily(snapshot: DeductionSnapshot, family: IndexedFamily, atYear?: number) {
  const member = (handle: string | null) => {
    if (!handle) return null;
    const tree = snapshot.treePeople.get(handle);
    if (!tree) return null;
    return {
      grampsId: tree.grampsId,
      name: tree.displayName,
      sex: tree.sex,
      birthYear: tree.birthYear,
      deathYear: tree.deathYear,
      ageAtYear: atYear != null && tree.birthYear != null ? atYear - tree.birthYear : null,
      alive:
        atYear == null ||
        aliveInWindow(tree.birthYear, tree.deathYear, atYear, atYear).pass,
      immichPersonId: snapshot.linksByHandle.get(handle) ?? null,
    };
  };
  return {
    familyId: family.handle,
    father: member(family.fatherHandle),
    mother: member(family.motherHandle),
    marriage: { date: family.marriageYear, place: family.marriagePlace },
    children: family.childHandles.map((handle) => member(handle)).filter(Boolean),
  };
}

function companionCounts(snapshot: DeductionSnapshot, personId: string) {
  const counts = new Map<string, { name: string; shared: number }>();
  for (const asset of snapshot.assets.values()) {
    const onAsset = asset.faceIds
      .map((id) => snapshot.faces.get(id))
      .filter((face) => face?.personId);
    if (!onAsset.some((face) => face?.personId === personId)) continue;
    for (const face of onAsset) {
      if (!face?.personId || face.personId === personId) continue;
      const current = counts.get(face.personId) ?? { name: face.personName ?? "", shared: 0 };
      current.shared += 1;
      counts.set(face.personId, current);
    }
  }
  return [...counts.entries()]
    .map(([personId, value]) => ({ personId, ...value }))
    .sort((a, b) => b.shared - a.shared);
}

export async function searchTreeCandidates(input: {
  window?: { from: number; to: number };
  age?: { min: number; max: number };
  sex?: "M" | "F";
  bornBetween?: { from: number; to: number };
  givenName?: string;
  surname?: string;
  name?: string;
  places?: string[];
  relatedTo?: { grampsId: string; maxDegrees?: number };
  linkState?: "any" | "linked" | "unlinked";
  limit?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const parsed = input.name
    ? parsePersonName(input.name, ctx.scope?.brief.names)
    : input.givenName || input.surname
      ? parsePersonName([input.givenName, input.surname].filter(Boolean).join(" "))
      : null;
  const eliminated = { byLifespan: 0, byAge: 0, bySex: 0, byPlace: 0 };
  let considered = 0;
  const candidates = [];
  for (const handle of ctx.selection.treeHandles) {
    const person = ctx.snapshot.treePeople.get(handle);
    if (!person) continue;
    considered += 1;
    const unknown: string[] = [];
    const passed: string[] = [];
    if (input.sex && person.sex !== "U" && person.sex !== input.sex) {
      eliminated.bySex += 1;
      continue;
    }
    if (input.sex && person.sex === "U") unknown.push("H-sex");
    else if (input.sex) passed.push("H-sex");
    if (input.window) {
      const life = aliveInWindow(person.birthYear, person.deathYear, input.window.from, input.window.to);
      if (!life.pass) {
        eliminated.byLifespan += 1;
        continue;
      }
      if (life.unknown) unknown.push("H1");
      else passed.push("H1");
      if (input.age) {
        const actual = ageInWindow(person.birthYear, input.window.from, input.window.to);
        if (!actual) unknown.push("H2");
        else if (!ageOverlaps(input.age, actual)) {
          eliminated.byAge += 1;
          continue;
        } else passed.push("H2");
      }
    }
    if (input.bornBetween) {
      if (person.birthYear == null) unknown.push("birth");
      else if (
        person.birthYear < input.bornBetween.from ||
        person.birthYear > input.bornBetween.to
      ) {
        eliminated.byLifespan += 1;
        continue;
      } else passed.push("birth");
    }
    if (input.places?.length) {
      const needles = input.places.map((place) => place.toLowerCase());
      const ok = person.placeNames.some((place) =>
        needles.some((needle) => place.toLowerCase().includes(needle)),
      );
      if (!ok && person.placeNames.length) {
        eliminated.byPlace += 1;
        continue;
      }
      if (!person.placeNames.length) unknown.push("place");
      else passed.push("place");
    }
    if (input.linkState === "linked" && !ctx.snapshot.linksByHandle.has(person.handle)) continue;
    if (input.linkState === "unlinked" && ctx.snapshot.linksByHandle.has(person.handle)) continue;
    let nameMatch: { grade: string; via: string } | null = null;
    if (parsed) {
      const married: string[] = [];
      for (const familyHandle of person.familyHandles) {
        const family = ctx.snapshot.families.get(familyHandle);
        const spouseId =
          family?.fatherHandle === person.handle ? family.motherHandle : family?.fatherHandle;
        const spouse = spouseId ? ctx.snapshot.treePeople.get(spouseId) : null;
        if (spouse?.surname) married.push(spouse.surname);
      }
      const match = matchParsedNames(parsed, {
        given: person.given,
        surname: person.surname,
        marriedSurnames: [...married, ...person.otherSurnames],
      });
      if (!match) continue;
      nameMatch = match;
    }
    const age =
      input.window && person.birthYear != null
        ? ageInWindow(person.birthYear, input.window.from, input.window.to)
        : null;
    candidates.push({
      grampsId: person.grampsId,
      handle: person.handle,
      name: person.displayName,
      nameMatch,
      sex: person.sex,
      birth: person.birthYear,
      death: person.deathYear,
      ageInWindow: age,
      immichPersonId: ctx.snapshot.linksByHandle.get(person.handle) ?? null,
      passed,
      unknown,
    });
  }
  const limit = Math.min(input.limit ?? 20, 100);
  return withIndexedAt(ctx, {
    candidates: candidates.slice(0, limit),
    considered,
    eliminated,
    notInTreeIsPossible: true,
  });
}

export async function getFamilyAt(input: {
  familyId?: string;
  grampsId?: string;
  as?: "parent" | "child";
  atYear?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  let family = input.familyId ? ctx.snapshot.families.get(input.familyId) ?? null : null;
  if (!family && input.grampsId) {
    const handle = ctx.snapshot.treeByGrampsId.get(input.grampsId) ?? input.grampsId;
    const person = ctx.snapshot.treePeople.get(handle);
    const preferred =
      input.as === "child"
        ? person?.parentFamilyHandles
        : input.as === "parent"
          ? person?.familyHandles
          : [...(person?.familyHandles ?? []), ...(person?.parentFamilyHandles ?? [])];
    family = (preferred ?? [])
      .map((id) => ctx.snapshot.families.get(id))
      .find((item): item is NonNullable<typeof item> => Boolean(item)) ?? null;
  }
  if (!family) throw new Error("Family not found");
  const view = describeFamily(ctx.snapshot, family, input.atYear);
  const household = (view.children ?? []).filter((child) => {
    if (!child || input.atYear == null) return false;
    return Boolean(child.alive && child.ageAtYear != null && child.ageAtYear < 21);
  });
  return withIndexedAt(ctx, { ...view, household });
}

export async function getRelationship(fromId: string, toId: string, refresh = false) {
  const ctx = await deductionContext({ refresh });
  const fromHandle = ctx.snapshot.treeByGrampsId.get(fromId) ?? fromId;
  const toHandle = ctx.snapshot.treeByGrampsId.get(toId) ?? toId;
  const from = ctx.snapshot.treePeople.get(fromHandle);
  const to = ctx.snapshot.treePeople.get(toHandle);
  if (!from || !to) throw new Error("One or both people were not found");
  const remote = await getRelation(from.handle, to.handle);
  const path = shortestFamilyPath(ctx.snapshot, from.handle, to.handle);
  return withIndexedAt(ctx, {
    relationship: describePath(ctx.snapshot, path) ?? (remote ? String(remote) : "unrelated in snapshot"),
    path: path.map((handle) => ({
      grampsId: ctx.snapshot.treePeople.get(handle)?.grampsId,
      name: ctx.snapshot.treePeople.get(handle)?.displayName,
      handle,
    })),
    byMarriage: false,
    api: remote,
  });
}

function shortestFamilyPath(
  snapshot: DeductionSnapshot,
  from: string,
  to: string,
): string[] {
  if (from === to) return [from];
  const prev = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const current = queue.shift()!;
    const person = snapshot.treePeople.get(current);
    if (!person) continue;
    const neighbours: string[] = [];
    for (const familyHandle of [...person.familyHandles, ...person.parentFamilyHandles]) {
      const family = snapshot.families.get(familyHandle);
      if (!family) continue;
      neighbours.push(
        ...[family.fatherHandle, family.motherHandle, ...family.childHandles].filter(
          (id): id is string => Boolean(id),
        ),
      );
    }
    for (const next of neighbours) {
      if (prev.has(next)) continue;
      prev.set(next, current);
      if (next === to) {
        const path = [to];
        let walk: string | null = to;
        while (walk && walk !== from) {
          walk = prev.get(walk) ?? null;
          if (walk) path.push(walk);
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}

function describePath(snapshot: DeductionSnapshot, path: string[]): string | null {
  if (path.length === 0) return null;
  if (path.length === 1) return "same person";
  return path.map((handle) => snapshot.treePeople.get(handle)?.displayName ?? handle).join(" — ");
}

export async function findTreeEvents(input: {
  types?: string[];
  window?: { from: number; to: number };
  places?: string[];
  involving?: { grampsId: string };
  limit?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const types = (input.types ?? []).map((type) => type.toLowerCase());
  const places = (input.places ?? []).map((place) => place.toLowerCase());
  let involve: string | null = null;
  if (input.involving?.grampsId) {
    involve = ctx.snapshot.treeByGrampsId.get(input.involving.grampsId) ?? input.involving.grampsId;
  }
  const events = [];
  for (const event of ctx.snapshot.events.values()) {
    if (types.length && !types.some((type) => event.type.toLowerCase().includes(type))) continue;
    if (input.window && event.year != null) {
      if (event.year < input.window.from || event.year > input.window.to) continue;
    }
    if (places.length) {
      if (!event.place || !places.some((place) => event.place!.toLowerCase().includes(place))) continue;
    }
    if (involve && !event.participantHandles.includes(involve)) continue;
    events.push({
      eventId: event.handle,
      type: event.type,
      date: event.year,
      place: event.place,
      participants: event.participantHandles.slice(0, 12).map((handle) => ({
        grampsId: ctx.snapshot.treePeople.get(handle)?.grampsId,
        name: ctx.snapshot.treePeople.get(handle)?.displayName,
        handle,
      })),
    });
  }
  const limit = Math.min(input.limit ?? 20, 100);
  return withIndexedAt(ctx, { events: events.slice(0, limit), total: events.length });
}

export async function matchFamilyComposition(input: {
  members: Array<{ label: string; sex?: "M" | "F"; age?: { min: number; max: number } }>;
  window: { from: number; to: number };
  surnames?: string[];
  allowMissing?: number;
  allowExtra?: number;
  limit?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const allowMissing = input.allowMissing ?? 1;
  const matches = [];
  const years: number[] = [];
  for (let year = input.window.from; year <= input.window.to; year += 1) years.push(year);
  const sample = years.length > 20 ? years.filter((_, index) => index % Math.ceil(years.length / 20) === 0) : years;
  let familiesTested = 0;
  for (const family of ctx.snapshot.families.values()) {
    if (!ctx.selection.familyHandles.has(family.handle) && ctx.selection.familyHandles.size) continue;
    const members = [family.fatherHandle, family.motherHandle, ...family.childHandles]
      .map((handle) => (handle ? ctx.snapshot.treePeople.get(handle) : null))
      .filter((person): person is IndexedTreePerson => Boolean(person));
    if (input.surnames?.length) {
      const ok = members.some((person) =>
        input.surnames!.some((surname) => person.surname?.toLowerCase() === surname.toLowerCase()),
      );
      if (!ok) continue;
    }
    familiesTested += 1;
    for (const year of sample) {
      const living = members.filter((person) => aliveInWindow(person.birthYear, person.deathYear, year, year).pass);
      let assigned = 0;
      const assignment = [];
      for (const slot of input.members) {
        const candidate = living.find((person) => {
          if (slot.sex && person.sex !== "U" && person.sex !== slot.sex) return false;
          if (slot.age && person.birthYear != null) {
            const age = year - person.birthYear;
            return ageOverlaps(slot.age, { min: age, max: age });
          }
          return true;
        });
        if (candidate) {
          assigned += 1;
          assignment.push({
            label: slot.label,
            grampsId: candidate.grampsId,
            name: candidate.displayName,
            ageThatYear: candidate.birthYear != null ? year - candidate.birthYear : null,
          });
        }
      }
      const missing = input.members.length - assigned;
      const extra = Math.max(0, living.length - assigned);
      if (missing <= allowMissing) {
        matches.push({
          familyId: family.handle,
          year,
          assignment,
          unmatchedMembers: missing,
          absentFamilyMembers: extra,
          fit: assigned,
        });
      }
    }
  }
  matches.sort((a, b) => b.fit - a.fit || a.unmatchedMembers - b.unmatchedMembers);
  return withIndexedAt(ctx, {
    matches: matches.slice(0, input.limit ?? 10),
    familiesTested,
  });
}

export async function getCooccurrence(input: {
  personId?: string;
  clusterId?: string;
  minShared?: number;
  weightByGroupSize?: boolean;
  limit?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const subject = input.personId ?? input.clusterId;
  if (!subject) throw new Error("Provide personId or clusterId");
  const minShared = input.minShared ?? 1;
  const weight = input.weightByGroupSize ?? true;
  const neighbours = new Map<string, { name: string; shared: number; weighted: number; assets: string[] }>();
  for (const asset of ctx.snapshot.assets.values()) {
    if (!ctx.selection.assetIds.has(asset.assetId)) continue;
    const faces = asset.faceIds.map((id) => ctx.snapshot.faces.get(id)).filter(Boolean);
    const on = faces.some((face) => face?.personId === subject);
    if (!on) continue;
    const share = weight ? weightedCooccurrence(asset.faceIds.length) : 1;
    for (const face of faces) {
      if (!face?.personId || face.personId === subject) continue;
      const row = neighbours.get(face.personId) ?? {
        name: face.personName ?? ctx.snapshot.immichPeople.get(face.personId)?.name ?? "",
        shared: 0,
        weighted: 0,
        assets: [],
      };
      row.shared += 1;
      row.weighted += share;
      row.assets.push(asset.assetId);
      neighbours.set(face.personId, row);
    }
  }
  const items = [...neighbours.entries()]
    .filter(([, row]) => row.shared >= minShared)
    .map(([personId, row]) => ({ personId, ...row }))
    .sort((a, b) => b.weighted - a.weighted);
  return withIndexedAt(ctx, { neighbours: items.slice(0, input.limit ?? 20) });
}

export async function findRelatedAssets(input: {
  assetId: string;
  signals?: string[];
  limit?: number;
  refresh?: boolean;
}) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const asset = ctx.snapshot.assets.get(input.assetId);
  if (!asset) throw new Error("Unknown asset");
  const wanted = new Set(input.signals ?? ["duplicate", "reverse", "print-size", "scan-order", "container", "people"]);
  const groups: Array<{ signal: string; assets: Array<{ assetId: string; reason: string }> }> = [];
  const scores = new Map<string, Set<string>>();
  const add = (signal: string, otherId: string, reason: string) => {
    if (otherId === asset.assetId) return;
    let group = groups.find((item) => item.signal === signal);
    if (!group) {
      group = { signal, assets: [] };
      groups.push(group);
    }
    group.assets.push({ assetId: otherId, reason });
    const set = scores.get(otherId) ?? new Set();
    set.add(signal);
    scores.set(otherId, set);
  };
  if (wanted.has("scan-order")) {
    for (const other of ctx.snapshot.assets.values()) {
      if (other.scanSession === asset.scanSession && Math.abs(other.scanPosition - asset.scanPosition) <= 2) {
        add("scan-order", other.assetId, `position ${other.scanPosition}`);
      }
    }
  }
  if (wanted.has("print-size") && asset.printWidthMm != null && asset.printHeightMm != null) {
    for (const other of ctx.snapshot.assets.values()) {
      if (other.printWidthMm == null || other.printHeightMm == null) continue;
      if (
        Math.abs(other.printWidthMm - asset.printWidthMm) <= 2 &&
        Math.abs(other.printHeightMm - asset.printHeightMm) <= 2
      ) {
        add("print-size", other.assetId, "within 2 mm");
      }
    }
  }
  if (wanted.has("container")) {
    const container = asset.tags.find((tag) => tag.includes("pouch") || tag.includes("bag"));
    if (container) {
      for (const other of ctx.snapshot.assets.values()) {
        if (other.tags.includes(container)) add("container", other.assetId, container);
      }
    }
  }
  if (wanted.has("people")) {
    const names = new Set(
      asset.faceIds
        .map((id) => ctx.snapshot.faces.get(id)?.personId)
        .filter((id): id is string => Boolean(id)),
    );
    for (const other of ctx.snapshot.assets.values()) {
      const shared = other.faceIds.some((id) => {
        const personId = ctx.snapshot.faces.get(id)?.personId;
        return personId && names.has(personId);
      });
      if (shared) add("people", other.assetId, "shared named people");
    }
  }
  if (wanted.has("reverse")) {
    const stem = asset.fileName.replace(/\.[^.]+$/, "");
    for (const other of ctx.snapshot.assets.values()) {
      if (other.state === "no-faces" && other.fileName.replace(/\.[^.]+$/, "").startsWith(stem.slice(0, 8))) {
        add("reverse", other.assetId, "similar file name and no faces");
      }
    }
  }
  if (wanted.has("duplicate")) {
    try {
      const groups = await getDuplicateGroups();
      for (const group of groups) {
        const ids = group.assets.map((item) => item.id);
        if (!ids.includes(asset.assetId)) continue;
        for (const otherId of ids) add("duplicate", otherId, group.duplicateId);
      }
    } catch {
      /* duplicates endpoint optional */
    }
  }
  if (wanted.has("visual")) {
    try {
      const data = await immichJson<{ assets?: { items?: Array<{ id: string }> } }>(
        "/api/search/smart",
        {
          method: "POST",
          body: JSON.stringify({ queryAssetId: asset.assetId, size: 12 }),
        },
      );
      (data.assets?.items ?? []).forEach((item, index) => {
        add("visual", item.id, `scene rank ${index + 1}`);
      });
    } catch {
      /* smart search optional */
    }
  }
  const combined = [...scores.entries()]
    .map(([assetId, signals]) => ({
      assetId,
      signals: [...signals],
      score: signals.size,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, input.limit ?? 20);
  return withIndexedAt(ctx, { groups, combined });
}

export async function findMentions(input: { name?: string; personId?: string; limit?: number; refresh?: boolean }) {
  const ctx = await deductionContext({ refresh: input.refresh });
  const needles: string[] = [];
  if (input.name) needles.push(input.name.toLowerCase());
  if (input.personId) {
    const person = ctx.snapshot.immichPeople.get(input.personId);
    if (person?.name) needles.push(person.name.toLowerCase());
    for (const given of person?.parsed.given ?? []) needles.push(given.toLowerCase());
  }
  const cleaned = needles.map((needle) => needle.replace(/\?/g, "")).filter(Boolean);
  const items = [];
  for (const asset of ctx.snapshot.assets.values()) {
    if (!asset.description) continue;
    const hay = asset.description.toLowerCase();
    if (cleaned.some((needle) => hay.includes(needle))) {
      items.push({
        assetId: asset.assetId,
        fileName: asset.fileName,
        source: "description",
        snippet: asset.description.slice(0, 240),
      });
    }
  }
  const transcripts = await listTranscriptions().catch(() => []);
  for (const row of transcripts) {
    const hay = row.text.toLowerCase();
    if (!cleaned.some((needle) => hay.includes(needle))) continue;
    if (items.some((item) => item.assetId === row.assetId && item.source === "transcription")) continue;
    items.push({
      assetId: row.assetId,
      fileName: ctx.snapshot.assets.get(row.assetId)?.fileName ?? "",
      source: "transcription",
      snippet: row.text.slice(0, 240),
    });
  }
  return withIndexedAt(ctx, { items: items.slice(0, input.limit ?? 20), total: items.length });
}
