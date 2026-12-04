"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GridLoadSentinel } from "@/components/grid/grid-load-sentinel";
import {
  FIT_ROW_PX,
  TileImages,
  fitTileWidthPx,
} from "@/components/grid/tile-images";
import { useAssetGridQuery } from "@/components/grid/use-asset-grid-query";
import { usePostcardTranscripts } from "@/components/grid/use-postcard-transcripts";
import { collapsePostcardPairs, parsePostcardFileName } from "@/lib/assets/postcard-pair";
import type { ImmichAlbum } from "@/lib/immich/types";

const EMPTY_ALBUM_SCOPE = "00000000-0000-0000-0000-000000000000";

type ReviewerAlbumGridProps = {
  albums: ImmichAlbum[];
  album: ImmichAlbum | null;
};

export function ReviewerAlbumGrid({
  albums,
  album,
}: ReviewerAlbumGridProps) {
  const router = useRouter();
  const {
    assets,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMoreError,
    loadMore,
  } = useAssetGridQuery(
    { mode: "album", albumId: album?.id ?? EMPTY_ALBUM_SCOPE },
    null,
    { persistQuery: false, enabled: album != null },
  );
  const collapse = useMemo(() => collapsePostcardPairs(assets), [assets]);
  const { transcripts } = usePostcardTranscripts(
    assets.map((item) => item.originalFileName),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-border px-4 py-3">
        <label className="block text-sm text-muted-foreground">
          Album
          <select
            className="mt-1 block w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-base text-foreground"
            value={album?.id ?? ""}
            onChange={(e) => {
              const id = e.target.value;
              if (id === (album?.id ?? "")) return;
              if (!id) {
                router.push("/reviewer");
                return;
              }
              router.push(`/reviewer?albumId=${encodeURIComponent(id)}`);
            }}
          >
            {albums.length === 0 ? (
              <option value="">No albums</option>
            ) : null}
            {albums.map((item) => (
              <option key={item.id} value={item.id}>
                {item.albumName} ({item.assetCount})
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {!album ? (
          <p className="text-sm text-muted-foreground">Choose an album.</p>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : loading && assets.length === 0 ? (
          <p className="text-sm text-muted-foreground">Loading photos…</p>
        ) : assets.length === 0 && !hasMore && !loadingMore ? (
          <p className="text-sm text-muted-foreground">This album has no photos.</p>
        ) : (
          <>
            <ul className="flex flex-wrap items-start gap-[var(--photo-grid-gap)]">
            {collapse.assets.map((asset) => {
              const writingMate = collapse.matesByPictureId.get(asset.id);
              const pairId = parsePostcardFileName(asset.originalFileName)?.stamp;
              return (
                <li
                  key={asset.id}
                  role="listitem"
                  className="shrink-0"
                  style={{
                    height: FIT_ROW_PX,
                    width: fitTileWidthPx(writingMate ?? asset),
                  }}
                >
                  <Link
                    href={`/reviewer/photo/${asset.id}?albumId=${encodeURIComponent(album.id)}`}
                    className="relative block size-full overflow-hidden rounded-md bg-muted ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <TileImages
                      asset={asset}
                      writingMate={writingMate}
                      fitImageWidth
                      transcript={pairId ? transcripts[pairId] : null}
                      transcriptPopup="sections"
                    />
                  </Link>
                </li>
              );
            })}
            </ul>
            <GridLoadSentinel
              hasMore={hasMore}
              loadingMore={loadingMore}
              error={loadMoreError}
              onLoadMore={loadMore}
            />
          </>
        )}
      </div>
    </div>
  );
}
