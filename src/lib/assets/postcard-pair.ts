/**
 * Postcard duplex scans pair by filename. See DES-010.
 * `card_YYYY-MM-DD_HH-mm-ss_f.jpg` is the picture; `_r` is the writing.
 */

const CARD_NAME =
  /^card_(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})_([fr])\.jpg$/;

export type PostcardSide = "f" | "r";

export type PostcardName = {
  stamp: string;
  side: PostcardSide;
};

type NamedAsset = {
  id: string;
  originalFileName: string;
};

export function parsePostcardFileName(name: string): PostcardName | null {
  const match = CARD_NAME.exec(name);
  if (!match) return null;
  return { stamp: match[1]!, side: match[2] as PostcardSide };
}

/** The other side's filename, or null when `name` is not a postcard scan. */
export function postcardMateFileName(name: string): string | null {
  const parsed = parsePostcardFileName(name);
  if (!parsed) return null;
  const other: PostcardSide = parsed.side === "f" ? "r" : "f";
  return `card_${parsed.stamp}_${other}.jpg`;
}

export type PostcardCollapse<T extends NamedAsset> = {
  assets: T[];
  matesByPictureId: Map<string, T>;
  hiddenWritingIds: Set<string>;
  hiddenWritingCount: number;
};

/**
 * Drop writing sides whose picture is in `assets`. The picture stays where
 * it sits. A writing side with no picture in the list stays a single tile.
 */
export function collapsePostcardPairs<T extends NamedAsset>(
  assets: readonly T[],
): PostcardCollapse<T> {
  const byName = new Map<string, T>();
  for (const asset of assets) {
    if (!byName.has(asset.originalFileName)) {
      byName.set(asset.originalFileName, asset);
    }
  }

  const hiddenWritingIds = new Set<string>();
  const matesByPictureId = new Map<string, T>();
  for (const asset of assets) {
    const parsed = parsePostcardFileName(asset.originalFileName);
    if (!parsed || parsed.side !== "r") continue;
    const picture = byName.get(`card_${parsed.stamp}_f.jpg`);
    if (!picture || picture.id === asset.id) continue;
    hiddenWritingIds.add(asset.id);
    matesByPictureId.set(picture.id, asset);
  }

  return {
    assets: assets.filter((asset) => !hiddenWritingIds.has(asset.id)),
    matesByPictureId,
    hiddenWritingIds,
    hiddenWritingCount: hiddenWritingIds.size,
  };
}

/**
 * Picture id when `assetId` is a writing side hidden by the collapse.
 * Any other id, including a writing side with no picture in the list, is unchanged.
 */
export function postcardPictureId<T extends NamedAsset>(
  assetId: string,
  collapse: Pick<PostcardCollapse<T>, "matesByPictureId">,
): string {
  for (const [pictureId, writing] of collapse.matesByPictureId) {
    if (writing.id === assetId) return pictureId;
  }
  return assetId;
}

/** Writing side for a picture filename, when that file is in `assets`. */
export function findPostcardWritingMate<T extends NamedAsset>(
  pictureFileName: string,
  assets: readonly T[],
): T | null {
  const parsed = parsePostcardFileName(pictureFileName);
  if (!parsed || parsed.side !== "f") return null;
  const mateName = `card_${parsed.stamp}_r.jpg`;
  return assets.find((asset) => asset.originalFileName === mateName) ?? null;
}
