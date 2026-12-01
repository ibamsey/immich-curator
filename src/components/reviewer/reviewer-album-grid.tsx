"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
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
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {assets.map((asset) => (
              <li key={asset.id}>
                <Link
                  href={`/reviewer/photo/${asset.id}?albumId=${encodeURIComponent(album.id)}`}
                  className="block overflow-hidden rounded-md bg-muted ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={assetThumbnailPath(asset.id, "thumbnail")}
                    alt={asset.originalFileName}
                    className="aspect-square w-full object-cover"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
