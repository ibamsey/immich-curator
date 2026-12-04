import type { AssetQueryGroup } from "@/lib/assets/grid-query-types";
import type { GridAsset } from "@/lib/assets/grid-asset";

/** Assets requested per grid page. Further pages load as the user scrolls. */
export const GRID_PAGE_SIZE = 100;

/**
 * Whether Immich has another search page.
 * A reported total equal to this page's length is treated as page-sized
 * (Immich sometimes echoes the page count instead of the library count).
 */
export function searchPageHasMore(
  rawCount: number,
  page: number,
  size: number,
  reportedTotal: number,
): boolean {
  if (rawCount <= 0 || size <= 0) return false;
  if (reportedTotal <= rawCount) return rawCount >= size;
  return page * size < reportedTotal;
}

export function appendAssets(
  prev: GridAsset[],
  incoming: GridAsset[],
): GridAsset[] {
  if (incoming.length === 0) return prev;
  const seen = new Set(prev.map((asset) => asset.id));
  const extra = incoming.filter((asset) => !seen.has(asset.id));
  if (extra.length === 0) return prev;
  return [...prev, ...extra];
}

/** Join the next page's groups onto the loaded ones, merging a shared key. */
export function mergeQueryGroups(
  prev: AssetQueryGroup[] | null,
  incoming: AssetQueryGroup[] | null,
): AssetQueryGroup[] | null {
  if (!incoming || incoming.length === 0) return prev;
  if (!prev || prev.length === 0) return incoming;
  const map = new Map(
    prev.map((group) => [group.key, { ...group, assets: [...group.assets] }]),
  );
  const order = prev.map((group) => group.key);
  for (const group of incoming) {
    const existing = map.get(group.key);
    if (!existing) {
      map.set(group.key, { ...group, assets: [...group.assets] });
      order.push(group.key);
      continue;
    }
    existing.assets = appendAssets(existing.assets, group.assets);
  }
  return order.map((key) => map.get(key)!);
}
