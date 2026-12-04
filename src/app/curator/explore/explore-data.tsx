import { connection } from "next/server";
import { getCuratorEnv, hasOperatorApiKey } from "@/lib/config/env";
import { getAlbum, getAlbumsForAsset } from "@/lib/immich/albums";
import { getSharedAlbumIds } from "@/lib/immich/shared-album-scope";
import { resolveOperatorUserIdCached } from "@/lib/immich/users";
import { ExploreWorkspace } from "@/components/explore/explore-workspace";
import { ConfigError } from "@/components/config-error";
import { loadShellContext } from "@/lib/server/shell-context";
import type { ImmichAlbum, ImmichAsset } from "@/lib/immich/types";

type ExploreData =
  | {
      ok: true;
      album: ImmichAlbum;
      assets: ImmichAsset[];
      initialSelectedAssetId: string | null;
    }
  | { ok: false; message: string };

async function loadExploreData(
  assetId: string | undefined,
  albumId: string | undefined,
): Promise<ExploreData> {
  try {
    const env = getCuratorEnv();
    const operatorUserId = await resolveOperatorUserIdCached();

    if (assetId) {
      const [forAsset, sharedIds] = await Promise.all([
        getAlbumsForAsset(assetId),
        getSharedAlbumIds(operatorUserId),
      ]);
      const shared = new Set(sharedIds);
      const album =
        (albumId && forAsset.find((item) => item.id === albumId && shared.has(item.id))) ||
        forAsset.find((item) => shared.has(item.id)) ||
        (env.defaultAlbumId
          ? forAsset.find((item) => item.id === env.defaultAlbumId)
          : undefined) ||
        forAsset[0] ||
        (env.defaultAlbumId ? await getAlbum(env.defaultAlbumId) : null);
      if (!album) {
        return {
          ok: false,
          message: "No shared album available for Explore context.",
        };
      }
      return {
        ok: true,
        album,
        assets: [],
        initialSelectedAssetId: assetId,
      };
    }

    if (!env.defaultAlbumId) {
      return {
        ok: false,
        message:
          "Set CURATOR_DEFAULT_ALBUM_ID or POUNDSGATE_ALBUM_ID in .env.local to the Poundsgate (or default) album UUID.",
      };
    }
    const album = await getAlbum(env.defaultAlbumId);
    return {
      ok: true,
      album,
      assets: [],
      initialSelectedAssetId: null,
    };
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Unexpected error loading album.";
    return { ok: false, message };
  }
}

type ExploreDataProps = {
  searchParams: Promise<{ assetId?: string; albumId?: string }>;
};

/**
 * Async server segment: uncached Immich fetches run inside Suspense on the parent route
 * so Cache Components / partial prefetch does not warn on navigation.
 */
export async function ExploreData({ searchParams }: ExploreDataProps) {
  await connection();
  const shell = await loadShellContext();
  const params = await searchParams;
  const assetId = params.assetId;
  const albumId = params.albumId;
  const data = await loadExploreData(assetId, albumId);

  if (!data.ok) {
    return <ConfigError shell={shell} message={data.message} />;
  }

  const operatorUserId = await resolveOperatorUserIdCached();
  return (
    <ExploreWorkspace
      shell={shell}
      album={data.album}
      assets={data.assets}
      initialSelectedAssetId={data.initialSelectedAssetId}
      curationConfig={{
        operatorUserId,
        operatorCommentsEnabled: hasOperatorApiKey(),
      }}
    />
  );
}
