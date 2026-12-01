import type {
  ImmichAsset,
  ImmichAssetFace,
  ImmichExif,
  ImmichTag,
} from "@/lib/immich/types";
import { isProvenanceTag, tagPath } from "@/lib/immich/tag-policy";
import {
  faceBoxIouFaces,
  faceBoxPercentForReference,
  faceBoxPercentToPixels,
  faceDisplayLabel,
} from "@/lib/people/face-box-layout";

/** Overlap required to treat two faces on different scans as the same face. */
const FACE_MATCH_IOU = 0.35;

export type DuplicateAlbumRef = {
  id: string;
  name: string;
};

export type DuplicateCardAsset = ImmichAsset & {
  faces: ImmichAssetFace[];
  albums: DuplicateAlbumRef[];
  width?: number;
  height?: number;
};

export type DuplicateCardGroup = {
  duplicateId: string;
  assets: DuplicateCardAsset[];
  suggestedKeepAssetIds?: string[];
};

/** Fields the discard plan reads. Cards from the duplicates API satisfy this. */
export type DuplicateDiscardInput = {
  id: string;
  originalFileName: string;
  description?: string | null;
  exifInfo?: Pick<ImmichExif, "description" | "latitude" | "longitude"> | null;
  tags?: ImmichTag[];
  faces: ImmichAssetFace[];
  albums: DuplicateAlbumRef[];
  isFavorite?: boolean;
  width?: number;
  height?: number;
};

export type DuplicateFaceCreate = {
  personId: string;
  imageWidth: number;
  imageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DuplicateDiscardPlan = {
  keepAssetId: string;
  removeAssetId: string;
  needsMerge: boolean;
  /** Lines for the confirm dialog. */
  summary: string[];
  /** Set when a named face cannot be placed. Delete must not run. */
  blockedReason: string | null;
  description: string | null;
  tagIds: string[];
  faceAssignments: { keeperFaceId: string; personId: string }[];
  faceCreates: DuplicateFaceCreate[];
  setFavorite: boolean;
  location: { latitude: number; longitude: number } | null;
  copyAlbums: boolean;
};

export function visibleDescription(
  asset: Pick<DuplicateDiscardInput, "description" | "exifInfo">,
): string {
  return (asset.description ?? asset.exifInfo?.description ?? "").trim();
}

export function faceLabels(asset: Pick<DuplicateDiscardInput, "faces">): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const face of asset.faces) {
    const key = face.person?.id ?? face.id;
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(faceDisplayLabel(face));
  }
  return labels;
}

export function catalogueTagLabels(asset: Pick<DuplicateDiscardInput, "tags">): string[] {
  return contentTags(asset).map((tag) => tag.label);
}

/**
 * Curated details on this asset that no other asset in the group has.
 * Scan time and import tags are ignored.
 */
export function onlyOnThisCopy(
  asset: DuplicateDiscardInput,
  others: DuplicateDiscardInput[],
): string[] {
  const labels: string[] = [];
  const mine = visibleDescription(asset);
  if (mine && others.every((other) => visibleDescription(other) !== mine)) {
    labels.push("description");
  }
  const otherPeople = new Set(
    others.flatMap((other) => namedFaces(other).map((face) => face.personId)),
  );
  for (const face of namedFaces(asset)) {
    if (!otherPeople.has(face.personId)) labels.push(face.name);
  }
  const otherTags = new Set(
    others.flatMap((other) => contentTags(other).map((tag) => tag.id)),
  );
  for (const tag of contentTags(asset)) {
    if (!otherTags.has(tag.id)) labels.push(tag.label);
  }
  const otherAlbums = new Set(
    others.flatMap((other) => other.albums.map((album) => album.id)),
  );
  for (const album of asset.albums) {
    if (!otherAlbums.has(album.id)) labels.push(album.name);
  }
  if (asset.isFavorite && others.every((other) => !other.isFavorite)) {
    labels.push("favourite");
  }
  if (locationOf(asset) && others.every((other) => !locationOf(other))) {
    labels.push("location");
  }
  return labels;
}

/** Photo the group starts on: Immich's suggestion, otherwise the first asset. */
export function defaultKeepId(group: {
  assets: { id: string }[];
  suggestedKeepAssetIds?: string[];
}): string | null {
  if (group.assets.length === 0) return null;
  const suggested = new Set(group.suggestedKeepAssetIds ?? []);
  return (
    group.assets.find((asset) => suggested.has(asset.id))?.id ??
    group.assets[0]!.id
  );
}

export function chooseKeeper<T extends { id: string }>(
  group: { assets: T[]; suggestedKeepAssetIds?: string[] },
  removeAssetId: string,
): T | null {
  const others = group.assets.filter((asset) => asset.id !== removeAssetId);
  if (others.length === 0) return null;
  const suggested = new Set(group.suggestedKeepAssetIds ?? []);
  return others.find((asset) => suggested.has(asset.id)) ?? others[0] ?? null;
}

export function discardPlanFor(
  group: {
    assets: DuplicateDiscardInput[];
    suggestedKeepAssetIds?: string[];
  },
  removeAssetId: string,
  keepAssetId?: string,
): DuplicateDiscardPlan | null {
  const remove = group.assets.find((asset) => asset.id === removeAssetId);
  if (!remove) return null;
  const keep = keepAssetId
    ? (group.assets.find((asset) => asset.id === keepAssetId) ?? null)
    : chooseKeeper(group, removeAssetId);
  if (!keep || keep.id === remove.id) return null;
  return planDuplicateDiscard(keep, remove);
}

/** Button label. The card lists `plan.summary` so this only states the direction. */
export function removalActionLabel(plan: DuplicateDiscardPlan): string {
  if (plan.blockedReason) return "Copy what fits onto the kept photo";
  if (plan.needsMerge) return "Copy onto the kept photo, then delete this file";
  return "Delete this file";
}

export function planDuplicateDiscard(
  keep: DuplicateDiscardInput,
  remove: DuplicateDiscardInput,
): DuplicateDiscardPlan {
  const summary: string[] = [];
  const keepText = visibleDescription(keep);
  const removeText = visibleDescription(remove);
  const description = mergedDescription(keepText, removeText);
  if (description != null) {
    summary.push(
      keepText && removeText && keepText !== removeText
        ? "Combine both descriptions on the kept photo"
        : "Copy the description onto the kept photo",
    );
  }

  const keepTagIds = new Set(contentTags(keep).map((tag) => tag.id));
  const tags = contentTags(remove).filter((tag) => !keepTagIds.has(tag.id));
  if (tags.length > 0) {
    summary.push(`Copy tags: ${tags.map((tag) => tag.label).join(", ")}`);
  }

  const faces = faceMerge(keep, remove);
  if (faces.names.length > 0) {
    summary.push(`Copy named faces: ${faces.names.join(", ")}`);
  }

  const keepAlbumIds = new Set(keep.albums.map((album) => album.id));
  const albums = remove.albums.filter((album) => !keepAlbumIds.has(album.id));
  if (albums.length > 0) {
    summary.push(`Add to albums: ${albums.map((album) => album.name).join(", ")}`);
  }

  const setFavorite = Boolean(remove.isFavorite) && !keep.isFavorite;
  if (setFavorite) summary.push("Mark the kept photo as a favourite");

  const keepLocation = locationOf(keep);
  const removeLocation = locationOf(remove);
  let location: DuplicateDiscardPlan["location"] = null;
  if (removeLocation && !keepLocation) {
    location = removeLocation;
    summary.push("Copy the map location onto the kept photo");
  } else if (
    removeLocation &&
    keepLocation &&
    (removeLocation.latitude !== keepLocation.latitude ||
      removeLocation.longitude !== keepLocation.longitude)
  ) {
    summary.push("Locations differ; the kept photo's location is left as it is");
  }

  const blockedReason =
    faces.unplaced.length > 0
      ? `Cannot place ${faces.unplaced.join(", ")} on the kept photo.`
      : null;
  if (blockedReason) summary.push(blockedReason);

  return {
    keepAssetId: keep.id,
    removeAssetId: remove.id,
    needsMerge: summary.length > 0,
    summary,
    blockedReason,
    description,
    tagIds: tags.map((tag) => tag.id),
    faceAssignments: faces.assignments,
    faceCreates: faces.creates,
    setFavorite,
    location,
    copyAlbums: albums.length > 0,
  };
}

function mergedDescription(keep: string, source: string): string | null {
  if (!source || source === keep) return null;
  if (!keep) return source;
  if (keep.includes(source)) return null;
  if (source.includes(keep)) return source;
  return `${keep}\n\n${source}`;
}

function contentTags(
  asset: Pick<DuplicateDiscardInput, "tags">,
): { id: string; label: string }[] {
  const seen = new Set<string>();
  const tags: { id: string; label: string }[] = [];
  for (const tag of asset.tags ?? []) {
    const label = tagPath(tag);
    if (!tag.id || isProvenanceTag(label) || seen.has(tag.id)) continue;
    seen.add(tag.id);
    tags.push({ id: tag.id, label });
  }
  return tags;
}

function namedFaces(
  asset: Pick<DuplicateDiscardInput, "faces">,
): { personId: string; name: string; face: ImmichAssetFace }[] {
  const seen = new Set<string>();
  const faces: { personId: string; name: string; face: ImmichAssetFace }[] = [];
  for (const face of asset.faces) {
    const personId = face.person?.id;
    const name = face.person?.name?.trim() ?? "";
    if (!personId || !name || seen.has(personId)) continue;
    seen.add(personId);
    faces.push({ personId, name, face });
  }
  return faces;
}

function locationOf(
  asset: Pick<DuplicateDiscardInput, "exifInfo">,
): { latitude: number; longitude: number } | null {
  const latitude = asset.exifInfo?.latitude;
  const longitude = asset.exifInfo?.longitude;
  if (latitude == null || longitude == null) return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude };
}

function imageSize(
  asset: Pick<DuplicateDiscardInput, "width" | "height" | "faces">,
): { width: number; height: number } | null {
  if (asset.width && asset.height) {
    return { width: asset.width, height: asset.height };
  }
  const face = asset.faces.find((item) => item.imageWidth > 0 && item.imageHeight > 0);
  if (!face) return null;
  return { width: face.imageWidth, height: face.imageHeight };
}

function faceMerge(
  keep: DuplicateDiscardInput,
  remove: DuplicateDiscardInput,
): {
  names: string[];
  assignments: { keeperFaceId: string; personId: string }[];
  creates: DuplicateFaceCreate[];
  unplaced: string[];
} {
  const keeperPersonIds = new Set(
    keep.faces
      .map((face) => face.person?.id)
      .filter((id): id is string => Boolean(id)),
  );
  const usedKeeperFaces = new Set<string>();
  const names: string[] = [];
  const assignments: { keeperFaceId: string; personId: string }[] = [];
  const creates: DuplicateFaceCreate[] = [];
  const unplaced: string[] = [];

  for (const named of namedFaces(remove)) {
    if (keeperPersonIds.has(named.personId)) continue;
    const best = keep.faces
      .filter((face) => !usedKeeperFaces.has(face.id))
      .map((face) => ({ face, iou: faceBoxIouFaces(named.face, face) }))
      .sort((a, b) => b.iou - a.iou)[0];
    const bestName = best?.face.person?.name?.trim() ?? "";
    if (best && best.iou >= FACE_MATCH_IOU && !bestName) {
      assignments.push({
        keeperFaceId: best.face.id,
        personId: named.personId,
      });
      usedKeeperFaces.add(best.face.id);
      keeperPersonIds.add(named.personId);
      names.push(named.name);
      continue;
    }
    const created = manualFaceOnKeeper(named.face, keep);
    if (!created) {
      unplaced.push(named.name);
      names.push(named.name);
      continue;
    }
    creates.push({ personId: named.personId, ...created });
    keeperPersonIds.add(named.personId);
    names.push(named.name);
  }

  return { names, assignments, creates, unplaced };
}

function manualFaceOnKeeper(
  sourceFace: ImmichAssetFace,
  keep: DuplicateDiscardInput,
): Omit<DuplicateFaceCreate, "personId"> | null {
  const size = imageSize(keep);
  if (!size) return null;
  const percent = faceBoxPercentForReference(sourceFace, size.width, size.height);
  if (!percent) return null;
  const pixels = faceBoxPercentToPixels(percent, size.width, size.height);
  const width = Math.round(pixels.x2 - pixels.x1);
  const height = Math.round(pixels.y2 - pixels.y1);
  if (width < 1 || height < 1) return null;
  return {
    imageWidth: size.width,
    imageHeight: size.height,
    x: Math.round(pixels.x1),
    y: Math.round(pixels.y1),
    width,
    height,
  };
}
