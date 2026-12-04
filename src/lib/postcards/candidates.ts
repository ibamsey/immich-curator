import { parsePostcardFileName } from "@/lib/assets/postcard-pair";
import { immichJsonTarget } from "@/lib/immich/client";
import { listTags } from "@/lib/immich/tags";
import { tagPath } from "@/lib/immich/tag-policy";
import type { ImmichAsset } from "@/lib/immich/types";

const MESSAGE_TAGS = ["card_message", "postcard/message", "postcard message"];

type SearchPage = {
  assets: { items: ImmichAsset[]; nextCursor?: string | null };
};

async function searchAll(filter: Record<string, unknown>): Promise<ImmichAsset[]> {
  const items: ImmichAsset[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const data = await immichJsonTarget<SearchPage>("/api/search/metadata", {
      method: "POST",
      body: JSON.stringify({
        size: 1000,
        filter,
        ...(cursor ? { cursor } : {}),
      }),
    });
    items.push(...data.assets.items);
    if (!data.assets.nextCursor) break;
    cursor = data.assets.nextCursor;
  }
  return items;
}

function messageSides(assets: readonly ImmichAsset[]): ImmichAsset[] {
  const seen = new Set<string>();
  const sides: ImmichAsset[] = [];
  for (const asset of assets) {
    const parsed = parsePostcardFileName(asset.originalFileName);
    if (!parsed || parsed.side !== "r") continue;
    if (seen.has(parsed.stamp)) continue;
    seen.add(parsed.stamp);
    sides.push(asset);
  }
  return sides;
}

/** Message sides tagged card_message, or named card_*_r.jpg when that tag is absent. */
export async function listMessageSides(): Promise<ImmichAsset[]> {
  const tags = await listTags();
  const tag = tags.find((item) =>
    MESSAGE_TAGS.includes(tagPath(item).toLowerCase()),
  );
  if (tag) {
    const tagged = await searchAll({ tagIds: { any: [tag.id] } });
    const sides = messageSides(tagged);
    if (sides.length > 0) return sides;
  }
  const named = await searchAll({
    originalFileName: { startsWith: "card_", endsWith: "_r.jpg" },
  });
  return messageSides(named);
}
