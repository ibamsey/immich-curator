"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PostcardTranscriptFields } from "@/components/grid/postcard-transcript-fields";
import { ReviewComments } from "@/components/reviewer/review-comments";
import { ReviewDescription } from "@/components/reviewer/review-description";
import { ReviewImage } from "@/components/reviewer/review-image";
import { ReviewPeople } from "@/components/reviewer/review-people";
import { Button } from "@/components/ui/button";
import { collapsePostcardPairs, parsePostcardFileName } from "@/lib/assets/postcard-pair";
import { adjacentAssetId } from "@/lib/reviewer/album-nav";
import {
  loadAssetFaces,
  patchCachedFacePerson,
  subscribePersonRenames,
  withPersonName,
} from "@/lib/people/load-asset-faces";
import type {
  ImmichAlbum,
  ImmichAsset,
  ImmichAssetFace,
  ImmichAssetWithEnrichment,
  ImmichPerson,
} from "@/lib/immich/types";
import type { TranscriptSections } from "@/lib/postcards/sections";

type ReviewWorkspaceProps = {
  album: ImmichAlbum;
  assets: ImmichAsset[];
  asset: ImmichAssetWithEnrichment;
  targetUserId: string | null;
  transcript?: TranscriptSections | null;
};

export function ReviewWorkspace({
  album,
  assets,
  asset: initialAsset,
  targetUserId,
  transcript = null,
}: ReviewWorkspaceProps) {
  const router = useRouter();
  const [asset, setAsset] = useState(initialAsset);
  const [faces, setFaces] = useState<ImmichAssetFace[]>([]);
  const [selectedFaceId, setSelectedFaceId] = useState<string | null>(null);
  const [hoveredFaceId, setHoveredFaceId] = useState<string | null>(null);
  const emphasizedFaceId = hoveredFaceId ?? selectedFaceId;

  useEffect(() => {
    let cancelled = false;
    void loadAssetFaces(asset.id)
      .then((next) => {
        if (!cancelled) setFaces(next);
      })
      .catch(() => {
        if (!cancelled) setFaces([]);
      });
    return () => {
      cancelled = true;
    };
  }, [asset.id]);

  useEffect(() => {
    return subscribePersonRenames((personId, name) => {
      setFaces((prev) => withPersonName(prev, personId, name));
    });
  }, []);

  const collapse = useMemo(() => collapsePostcardPairs(assets), [assets]);
  const writingMate = collapse.matesByPictureId.get(asset.id) ?? null;
  const ids = useMemo(
    () => collapse.assets.map((item) => item.id),
    [collapse],
  );
  const index = ids.indexOf(asset.id);
  const prevId = adjacentAssetId(ids, asset.id, -1);
  const nextId = adjacentAssetId(ids, asset.id, 1);

  const go = useCallback(
    (delta: 1 | -1) => {
      const id = adjacentAssetId(ids, asset.id, delta);
      if (!id) return;
      router.push(
        `/reviewer/photo/${id}?albumId=${encodeURIComponent(album.id)}`,
      );
    },
    [album.id, asset.id, ids, router],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  function onPersonAssigned(faceId: string, person: ImmichPerson) {
    setFaces((prev) =>
      withPersonName(
        prev.map((item) => (item.id === faceId ? { ...item, person } : item)),
        person.id,
        person.name,
      ),
    );
    patchCachedFacePerson(asset.id, faceId, person);
    setSelectedFaceId(faceId);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-border px-4 py-2">
        <Link
          href={`/reviewer?albumId=${encodeURIComponent(album.id)}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {album.albumName}
        </Link>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {writingMate ? (
          <div className="relative min-h-0 min-w-0 flex-1 bg-background">
            <div className="absolute bottom-[2%] right-[14%] z-10 h-2/3 w-2/3 overflow-hidden rounded-md border border-white/85 bg-black shadow-[0_12px_40px_rgba(0,0,0,0.55)] hover:z-30">
              <ReviewImage
                assetId={asset.id}
                alt={asset.originalFileName}
                faces={faces}
                selectedFaceId={selectedFaceId}
                emphasizedFaceId={emphasizedFaceId}
                onSelectFaceId={setSelectedFaceId}
                onHoverFaceId={setHoveredFaceId}
                onUnknownFace={setSelectedFaceId}
                canPrev={false}
                canNext={false}
                onNavigate={go}
                positionLabel=""
                showNavigation={false}
              />
              <span className="pointer-events-none absolute left-2 top-2 z-30 rounded-sm bg-black/70 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/80">
                Picture
              </span>
            </div>
            <div className="absolute right-[2%] top-[2%] z-20 h-2/3 w-2/3 overflow-hidden rounded-md border border-white/85 bg-black shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
              <ReviewImage
                assetId={writingMate.id}
                alt={writingMate.originalFileName}
                faces={[]}
                selectedFaceId={null}
                emphasizedFaceId={null}
                onSelectFaceId={() => {}}
                onHoverFaceId={() => {}}
                onUnknownFace={() => {}}
                canPrev={false}
                canNext={false}
                onNavigate={go}
                positionLabel=""
                showNavigation={false}
              />
              <span className="pointer-events-none absolute left-2 top-2 z-30 rounded-sm bg-black/70 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/80">
                Message
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              disabled={!prevId}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 z-40 size-11 -translate-y-1/2 bg-black/55 text-white shadow-md hover:bg-black/75 disabled:opacity-30"
              onClick={() => go(-1)}
            >
              <ChevronLeft className="size-6" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              disabled={!nextId}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 z-40 size-11 -translate-y-1/2 bg-black/55 text-white shadow-md hover:bg-black/75 disabled:opacity-30"
              onClick={() => go(1)}
            >
              <ChevronRight className="size-6" />
            </Button>
            {index >= 0 ? (
              <span className="pointer-events-none absolute bottom-2 left-1/2 z-40 -translate-x-1/2 rounded-md bg-black/55 px-2 py-0.5 text-xs tabular-nums text-white/90 shadow-md">
                {index + 1} / {ids.length}
              </span>
            ) : null}
          </div>
        ) : (
          <ReviewImage
            assetId={asset.id}
            alt={asset.originalFileName}
            faces={faces}
            selectedFaceId={selectedFaceId}
            emphasizedFaceId={emphasizedFaceId}
            onSelectFaceId={setSelectedFaceId}
            onHoverFaceId={setHoveredFaceId}
            onUnknownFace={setSelectedFaceId}
            canPrev={Boolean(prevId)}
            canNext={Boolean(nextId)}
            onNavigate={go}
            positionLabel={
              index >= 0 ? `${index + 1} / ${ids.length}` : ""
            }
          />
        )}
        <aside className="min-h-0 w-full shrink-0 space-y-6 overflow-y-auto border-t border-border p-4 lg:w-80 lg:border-t-0 lg:border-l">
          <ReviewComments
            key={`comments-${asset.id}`}
            albumId={album.id}
            assetId={asset.id}
            targetUserId={targetUserId}
          />
          {transcript ? (
            <PostcardTranscriptFields
              key={parsePostcardFileName(asset.originalFileName)?.stamp ?? asset.id}
              pairId={parsePostcardFileName(asset.originalFileName)?.stamp ?? ""}
              sections={transcript}
            />
          ) : null}
          <ReviewDescription
            key={`description-${asset.id}`}
            asset={asset}
            onAssetUpdated={setAsset}
          />
          <ReviewPeople
            assetId={asset.id}
            faces={faces}
            selectedFaceId={selectedFaceId}
            emphasizedFaceId={emphasizedFaceId}
            onSelectFaceId={setSelectedFaceId}
            onHoverFaceId={setHoveredFaceId}
            onPersonAssigned={onPersonAssigned}
          />
        </aside>
      </div>
    </div>
  );
}
