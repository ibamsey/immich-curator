import { copyAssetAlbums, deleteAsset, updateAsset } from "@/lib/immich/assets";
import { getAlbumsForAsset } from "@/lib/immich/albums";
import { ImmichApiError, immichJsonTarget } from "@/lib/immich/client";
import {
  assignFaceToPerson,
  createManualFace,
  getAssetFaces,
} from "@/lib/immich/faces";
import { attachTagToAsset } from "@/lib/immich/tags";
import type { ImmichAsset, ImmichDuplicateGroup } from "@/lib/immich/types";
import {
  planDuplicateDiscard,
  type DuplicateCardAsset,
  type DuplicateCardGroup,
  type DuplicateDiscardPlan,
} from "@/lib/duplicates/discard-plan";

export type { DuplicateCardAsset, DuplicateCardGroup };

export async function getDuplicateGroups(): Promise<ImmichDuplicateGroup[]> {
  return immichJsonTarget<ImmichDuplicateGroup[]>("/api/duplicates");
}

export async function getDuplicateGroupCards(): Promise<DuplicateCardGroup[]> {
  const groups = await getDuplicateGroups();
  const assets = groups.flatMap((group) => group.assets);
  const cards = await enrichAssets(assets);
  return groups.map((group) => ({
    duplicateId: group.duplicateId,
    suggestedKeepAssetIds: group.suggestedKeepAssetIds,
    assets: group.assets.map((asset) => cards.get(asset.id)!),
  }));
}

export async function discardDuplicateAsset(
  removeAssetId: string,
  keepAssetId: string,
): Promise<{
  removeAssetId: string;
  keepAssetId: string;
  merged: boolean;
  summary: string[];
}> {
  const groups = await getDuplicateGroups();
  const group = groups.find((item) =>
    item.assets.some((asset) => asset.id === removeAssetId),
  );
  if (!group) {
    throw new ImmichApiError("That photo is not in a duplicate group.", 404);
  }
  const remove = group.assets.find((asset) => asset.id === removeAssetId);
  const keep = group.assets.find((asset) => asset.id === keepAssetId);
  if (!remove || !keep || remove.id === keep.id) {
    throw new ImmichApiError(
      "Choose a different photo in this group to keep.",
      400,
    );
  }
  const cards = await enrichAssets([remove, keep]);
  const removeCard = cards.get(remove.id);
  const keepCard = cards.get(keep.id);
  if (!removeCard || !keepCard) {
    throw new ImmichApiError("Could not load both photos in the group.", 502);
  }
  const plan = planDuplicateDiscard(keepCard, removeCard);
  await applyDiscardPlan(plan);
  if (plan.blockedReason) {
    const copied = plan.summary.filter((line) => line !== plan.blockedReason);
    const prefix =
      copied.length > 0
        ? `Copied what could be moved (${copied.join("; ")}). `
        : "";
    throw new ImmichApiError(
      `${prefix}${plan.blockedReason} The extra photo was not deleted.`,
      409,
    );
  }
  try {
    await deleteAsset(removeAssetId);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    throw new ImmichApiError(
      `Metadata was copied onto the kept photo, but deleting the extra file failed: ${message}`,
      500,
    );
  }
  return {
    removeAssetId,
    keepAssetId: keep.id,
    merged: plan.needsMerge,
    summary: plan.summary,
  };
}

async function applyDiscardPlan(plan: DuplicateDiscardPlan): Promise<void> {
  if (plan.description != null) {
    await updateAsset(plan.keepAssetId, { description: plan.description });
  }
  for (const tagId of plan.tagIds) {
    await attachTagToAsset(plan.keepAssetId, { tagId });
  }
  for (const assignment of plan.faceAssignments) {
    await assignFaceToPerson(assignment.keeperFaceId, assignment.personId);
  }
  for (const created of plan.faceCreates) {
    await createManualFace({
      assetId: plan.keepAssetId,
      personId: created.personId,
      imageWidth: created.imageWidth,
      imageHeight: created.imageHeight,
      x: created.x,
      y: created.y,
      width: created.width,
      height: created.height,
    });
  }
  if (plan.setFavorite) {
    await updateAsset(plan.keepAssetId, { isFavorite: true });
  }
  if (plan.location) {
    await updateAsset(plan.keepAssetId, plan.location);
  }
  if (plan.copyAlbums) {
    await copyAssetAlbums(plan.removeAssetId, plan.keepAssetId);
  }
}

async function enrichAssets(
  assets: ImmichAsset[],
): Promise<Map<string, DuplicateCardAsset>> {
  const unique = [...new Map(assets.map((asset) => [asset.id, asset])).values()];
  const [faceLists, albumLists] = await Promise.all([
    mapPool(unique, 6, (asset) => getAssetFaces(asset.id)),
    mapPool(unique, 6, (asset) => getAlbumsForAsset(asset.id)),
  ]);
  const cards = new Map<string, DuplicateCardAsset>();
  unique.forEach((asset, index) => {
    const raw = asset as ImmichAsset & { width?: unknown; height?: unknown };
    cards.set(asset.id, {
      ...asset,
      width: typeof raw.width === "number" ? raw.width : undefined,
      height: typeof raw.height === "number" ? raw.height : undefined,
      faces: faceLists[index] ?? [],
      albums: (albumLists[index] ?? []).map((album) => ({
        id: album.id,
        name: album.albumName,
      })),
    });
  });
  return cards;
}

async function mapPool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (item === undefined) continue;
      results[index] = await fn(item);
    }
  }
  const workers = Math.min(limit, Math.max(1, items.length));
  if (items.length === 0) return results;
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}
