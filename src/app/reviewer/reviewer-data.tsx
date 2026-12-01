import { connection } from "next/server";
import { ReviewerAlbumGrid } from "@/components/reviewer/reviewer-album-grid";
import { ReviewerShell } from "@/components/reviewer/reviewer-shell";
import { getCuratorEnv } from "@/lib/config/env";
import { getAlbum, getAlbumAssets, getAllAlbums } from "@/lib/immich/albums";
import { loadShellContext } from "@/lib/server/shell-context";
import type { ImmichAlbum, ImmichAsset } from "@/lib/immich/types";

type GridLoad =
  | { ok: true; albums: ImmichAlbum[]; album: ImmichAlbum | null; assets: ImmichAsset[] }
  | { ok: false; message: string };

async function loadGrid(albumId: string | undefined): Promise<GridLoad> {
  try {
    const env = getCuratorEnv();
    const albums = await getAllAlbums();
    const selectedId = albumId ?? env.defaultAlbumId ?? albums[0]?.id;
    if (!selectedId) {
      return { ok: true, albums, album: null, assets: [] };
    }
    const album =
      albums.find((item) => item.id === selectedId) ??
      (await getAlbum(selectedId));
    const assets = await getAlbumAssets(album.id);
    return { ok: true, albums, album, assets };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Could not load albums.",
    };
  }
}

type ReviewerDataProps = {
  searchParams: Promise<{ albumId?: string }>;
};

export async function ReviewerData({ searchParams }: ReviewerDataProps) {
  await connection();
  const shell = await loadShellContext();
  const params = await searchParams;
  const data = await loadGrid(params.albumId);

  if (!data.ok) {
    return (
      <ReviewerShell connectionOk={shell.connectionOk}>
        <div className="p-6">
          <h1 className="text-lg font-semibold">Cannot load photos</h1>
          <p className="mt-2 text-sm text-muted-foreground">{data.message}</p>
        </div>
      </ReviewerShell>
    );
  }

  return (
    <ReviewerShell connectionOk={shell.connectionOk}>
      <ReviewerAlbumGrid
        albums={data.albums}
        album={data.album}
        assets={data.assets}
      />
    </ReviewerShell>
  );
}
