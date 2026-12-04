"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FIT_ROW_PX,
  TileImages,
  fitTileWidthPx,
} from "@/components/grid/tile-images";
import { usePostcardTranscripts } from "@/components/grid/use-postcard-transcripts";
import { collapsePostcardPairs, parsePostcardFileName } from "@/lib/assets/postcard-pair";
import type { ImmichAlbum, ImmichAsset } from "@/lib/immich/types";

type ReviewerAlbumGridProps = {
  albums: ImmichAlbum[];
  album: ImmichAlbum | null;
  assets: ImmichAsset[];
};

export function ReviewerAlbumGrid({
  albums,
  album,
  assets,
}: ReviewerAlbumGridProps) {
  const router = useRouter();
  const collapse = useMemo(() => collapsePostcardPairs(assets), [assets]);
  const transcripts = usePostcardTranscripts(
    assets.map((item) => item.originalFileName),
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-border px-4 py-3">
        <label className="block text-sm text-muted-foreground">
          Album
          <select
            className="mt-1 block w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-base text-foreground"
            value={album?.id ?? ""}
            onChange={(e) => {
              const id = e.target.value;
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
        ) : assets.length === 0 ? (
          <p className="text-sm text-muted-foreground">This album has no photos.</p>
        ) : (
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
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
