"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PostcardTranscriptFields } from "@/components/grid/postcard-transcript-fields";
import { ReviewComments } from "@/components/reviewer/review-comments";
import { ReviewDescription } from "@/components/reviewer/review-description";
import { ReviewImage } from "@/components/reviewer/review-image";
import { ReviewPeople } from "@/components/reviewer/review-people";
import { collapsePostcardPairs } from "@/lib/assets/postcard-pair";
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
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
            <figure className="flex h-[70vh] shrink-0 flex-col">
              <figcaption className="shrink-0 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Picture
              </figcaption>
              <div className="relative min-h-0 flex-1">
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
              </div>
            </figure>
            <figure className="flex h-[70vh] shrink-0 flex-col border-t border-border">
              <figcaption className="shrink-0 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Message
              </figcaption>
              <div className="relative min-h-0 flex-1">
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
              </div>
            </figure>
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
          {transcript ? <PostcardTranscriptFields sections={transcript} /> : null}
          <ReviewDescription
            key={asset.id}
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
          <ReviewComments
            key={asset.id}
            albumId={album.id}
            assetId={asset.id}
            targetUserId={targetUserId}
          />
        </aside>
      </div>
    </div>
  );
}
