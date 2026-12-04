import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ReviewWorkspace } from "@/components/reviewer/review-workspace";
import { ReviewerShell } from "@/components/reviewer/reviewer-shell";
import { normalizeAssetDetail } from "@/lib/assets/grid-asset";
import {
  collapsePostcardPairs,
  parsePostcardFileName,
  postcardPictureId,
} from "@/lib/assets/postcard-pair";
import { loadPostcardTranscripts } from "@/lib/gramps/postcard-transcripts";
import type { TranscriptSections } from "@/lib/postcards/sections";
import { getCuratorEnv } from "@/lib/config/env";
import { getAlbum, getAlbumAssets } from "@/lib/immich/albums";
import { getAsset, getCurrentUser } from "@/lib/immich/assets";
import { resolveExploreForAsset } from "@/lib/immich/explore-context";
import { resolveOperatorUserIdCached } from "@/lib/immich/users";
import { loadShellContext } from "@/lib/server/shell-context";
import type { ImmichAlbum, ImmichAsset, ImmichAssetWithEnrichment } from "@/lib/immich/types";

type PhotoLoad =
  | { ok: true; redirectTo: string }
  | {
      ok: true;
      redirectTo?: undefined;
      album: ImmichAlbum;
      assets: ImmichAsset[];
      asset: ImmichAssetWithEnrichment;
      targetUserId: string | null;
      transcript: TranscriptSections | null;
    }
  | { ok: false; message: string };

async function loadPhoto(
  assetId: string,
  albumId: string | undefined,
): Promise<PhotoLoad> {
  try {
    const env = getCuratorEnv();
    const operatorUserId = await resolveOperatorUserIdCached();
    const asset = normalizeAssetDetail(
      (await getAsset(assetId)) as unknown as Record<string, unknown>,
    );
    let album: ImmichAlbum;
    let assets: ImmichAsset[];
    if (albumId) {
      album = await getAlbum(albumId);
      assets = await getAlbumAssets(albumId);
    } else {
      const ctx = await resolveExploreForAsset(
        assetId,
        operatorUserId,
        env.defaultAlbumId ?? null,
        null,
      );
      album = ctx.album;
      assets = ctx.assets;
    }
    const me = await getCurrentUser();
    const pictureId = postcardPictureId(
      assetId,
      collapsePostcardPairs(assets),
    );
    if (pictureId !== assetId) {
      const query = albumId
        ? `?albumId=${encodeURIComponent(albumId)}`
        : "";
      return {
        ok: true,
        redirectTo: `/reviewer/photo/${pictureId}${query}`,
      };
    }
    const pairId = parsePostcardFileName(asset.originalFileName)?.stamp;
    let transcript: TranscriptSections | null = null;
    if (pairId) {
      try {
        const found = await loadPostcardTranscripts([pairId]);
        transcript = found[pairId] ?? null;
      } catch {
        transcript = null;
      }
    }
    return {
      ok: true,
      album,
      assets,
      asset,
      targetUserId: me.id,
      transcript,
    };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Could not load photo.",
    };
  }
}

type PhotoDataProps = {
  params: Promise<{ assetId: string }>;
  searchParams: Promise<{ albumId?: string }>;
};

export async function PhotoData({ params, searchParams }: PhotoDataProps) {
  await connection();
  const shell = await loadShellContext();
  const { assetId } = await params;
  const { albumId } = await searchParams;
  const data = await loadPhoto(assetId, albumId);

  if (!data.ok) {
    return (
      <ReviewerShell connectionOk={shell.connectionOk}>
        <div className="p-6">
          <h1 className="text-lg font-semibold">Cannot load photo</h1>
          <p className="mt-2 text-sm text-muted-foreground">{data.message}</p>
        </div>
      </ReviewerShell>
    );
  }

  if (!("album" in data)) {
    redirect(data.redirectTo);
  }

  return (
    <ReviewerShell connectionOk={shell.connectionOk}>
      <ReviewWorkspace
        key={data.asset.id}
        album={data.album}
        assets={data.assets}
        asset={data.asset}
        targetUserId={data.targetUserId}
        transcript={data.transcript}
      />
    </ReviewerShell>
  );
}
