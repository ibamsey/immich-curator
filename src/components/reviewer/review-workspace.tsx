"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReviewComments } from "@/components/reviewer/review-comments";
import { ReviewDescription } from "@/components/reviewer/review-description";
import { ReviewImage } from "@/components/reviewer/review-image";
import { ReviewPeople } from "@/components/reviewer/review-people";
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

type ReviewWorkspaceProps = {
  album: ImmichAlbum;
  assets: ImmichAsset[];
  asset: ImmichAssetWithEnrichment;
  targetUserId: string | null;
};

export function ReviewWorkspace({
  album,
  assets,
  asset: initialAsset,
  targetUserId,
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

  const ids = useMemo(() => assets.map((item) => item.id), [assets]);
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
        <aside className="min-h-0 w-full shrink-0 space-y-6 overflow-y-auto border-t border-border p-4 lg:w-80 lg:border-t-0 lg:border-l">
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
