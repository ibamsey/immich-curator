"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import {
  catalogueTagLabels,
  discardPlanFor,
  faceLabels,
  onlyOnThisCopy,
  removalActionLabel,
  visibleDescription,
  type DuplicateCardAsset,
  type DuplicateCardGroup,
  type DuplicateDiscardPlan,
} from "@/lib/duplicates/discard-plan";
import {
  containedImageRect,
  faceBoxOnImage,
  faceDisplayLabel,
} from "@/lib/people/face-box-layout";

type DuplicateAssetCardProps = {
  group: DuplicateCardGroup;
  asset: DuplicateCardAsset;
  keepAssetId: string;
  busy: boolean;
  onKeep: () => void;
  onDiscard: (plan: DuplicateDiscardPlan) => void;
};

export function DuplicateAssetCard({
  group,
  asset,
  keepAssetId,
  busy,
  onKeep,
  onDiscard,
}: DuplicateAssetCardProps) {
  const kept = asset.id === keepAssetId;
  const plan = kept ? null : discardPlanFor(group, asset.id, keepAssetId);
  const suggested = (group.suggestedKeepAssetIds ?? []).includes(asset.id);
  const description = visibleDescription(asset);
  const faces = faceLabels(asset);
  const tags = catalogueTagLabels(asset);
  const onlyHere = onlyOnThisCopy(
    asset,
    group.assets.filter((item) => item.id !== asset.id),
  );
  const hasLocation =
    asset.exifInfo?.latitude != null && asset.exifInfo?.longitude != null;

  return (
    <figure
      className={cn(
        "flex w-[240px] shrink-0 flex-col overflow-hidden rounded-md border bg-card",
        kept ? "border-primary ring-2 ring-primary/30" : "border-border",
      )}
    >
      <DuplicateThumb asset={asset} />
      <figcaption className="flex flex-1 flex-col gap-1.5 border-t border-border px-2 py-2 text-xs">
        <span className="line-clamp-2 font-medium" title={asset.originalFileName}>
          {asset.originalFileName}
        </span>
        <p
          className={cn(
            "line-clamp-5 whitespace-pre-wrap",
            description ? "text-foreground" : "italic text-muted-foreground",
          )}
          title={description || undefined}
        >
          {description || "No description"}
        </p>
        <p className="text-muted-foreground">
          <span className="text-foreground">Faces: </span>
          {faces.length > 0 ? faces.join(", ") : "No faces"}
        </p>
        {tags.length > 0 ? (
          <p className="text-muted-foreground">
            <span className="text-foreground">Tags: </span>
            {tags.join(", ")}
          </p>
        ) : null}
        {asset.albums.length > 0 ? (
          <p className="text-muted-foreground">
            <span className="text-foreground">Albums: </span>
            {asset.albums.map((album) => album.name).join(", ")}
          </p>
        ) : null}
        {asset.isFavorite ? <p>Favourite</p> : null}
        {hasLocation ? <p className="text-muted-foreground">Location set</p> : null}
        {onlyHere.length > 0 ? (
          <p className="text-foreground">
            Only on this copy: {onlyHere.join(", ")}
          </p>
        ) : null}
        {suggested ? (
          <p className="text-muted-foreground">Immich suggests keeping this copy.</p>
        ) : null}
        {kept ? (
          <p className="mt-auto font-medium text-foreground">Kept photo</p>
        ) : (
          <div className="mt-auto flex flex-col gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-auto w-full whitespace-normal py-1"
              disabled={busy}
              onClick={onKeep}
            >
              Keep this photo instead
            </Button>
            {plan ? (
              <>
                {plan.needsMerge ? (
                  <div>
                    <p className="text-foreground">
                      Copied onto the kept photo before this file is deleted:
                    </p>
                    <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                      {plan.summary.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p>
                    Nothing to copy. The kept photo already has this copy&apos;s
                    description, faces, and catalogue tags.
                  </p>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-auto w-full flex-col gap-0 whitespace-normal py-1.5 leading-snug"
                  disabled={busy}
                  aria-label={`${removalActionLabel(plan)} (${asset.originalFileName})`}
                  onClick={() => onDiscard(plan)}
                >
                  {plan.needsMerge ? (
                    <>
                      <span>Copy onto the kept photo,</span>
                      <span>then delete this file</span>
                    </>
                  ) : (
                    <>
                      <Trash2 aria-hidden />
                      Delete this file
                    </>
                  )}
                </Button>
              </>
            ) : null}
          </div>
        )}
      </figcaption>
    </figure>
  );
}

type ThumbLayout = {
  containerW: number;
  containerH: number;
  naturalW: number;
  naturalH: number;
};

function DuplicateThumb({ asset }: { asset: DuplicateCardAsset }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<ThumbLayout | null>(null);

  const measure = useCallback(() => {
    const host = hostRef.current;
    const img = host?.querySelector("img");
    if (!host || !img?.naturalWidth || !img.naturalHeight) return;
    setLayout({
      containerW: host.clientWidth,
      containerH: host.clientHeight,
      naturalW: img.naturalWidth,
      naturalH: img.naturalHeight,
    });
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(host);
    return () => observer.disconnect();
  }, [measure]);

  const imageRect =
    layout &&
    containedImageRect(
      layout.containerW,
      layout.containerH,
      layout.naturalW,
      layout.naturalH,
    );

  return (
    <div ref={hostRef} className="relative aspect-square w-full bg-muted">
      {/* Absolute so the photo's intrinsic height cannot stretch this square.
          In-flow object-contain was doing that for portraits, and the boxes
          were then inset as if the square were still square. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={assetThumbnailPath(asset.id, "thumbnail")}
        alt=""
        className="absolute inset-0 size-full object-contain"
        loading="lazy"
        onLoad={measure}
      />
      {imageRect && layout ? (
        <div
          className="pointer-events-none absolute"
          style={{
            left: imageRect.x,
            top: imageRect.y,
            width: imageRect.width,
            height: imageRect.height,
          }}
        >
          {asset.faces.map((face) => {
            const box = faceBoxOnImage(face, layout.naturalW, layout.naturalH);
            if (!box) return null;
            return (
              <div
                key={face.id}
                className="absolute border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
                style={{
                  left: `${box.left}%`,
                  top: `${box.top}%`,
                  width: `${box.width}%`,
                  height: `${box.height}%`,
                }}
              >
                <span className="absolute left-0 top-0 max-w-full truncate bg-black/75 px-0.5 text-[9px] leading-tight text-white">
                  {faceDisplayLabel(face)}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
