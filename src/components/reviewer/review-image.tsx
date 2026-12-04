"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReviewImageZoom } from "@/components/reviewer/use-review-image-zoom";
import { assetOriginalPath } from "@/lib/immich/asset-original-path";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import {
  containedImageRect,
  faceBoxOnImage,
  percentBoxToDisplayRect,
} from "@/lib/people/face-box-layout";
import { personDisplayName } from "@/lib/people/anonymous-person-label";
import {
  fitZoom,
  mapFitRectThroughZoom,
  zoomToFace,
} from "@/lib/reviewer/image-zoom";
import { cn } from "@/lib/utils";
import type { ImmichAssetFace } from "@/lib/immich/types";

type ImageLayout = {
  containerW: number;
  containerH: number;
  naturalW: number;
  naturalH: number;
};

type ReviewImageProps = {
  assetId: string;
  alt: string;
  faces: ImmichAssetFace[];
  selectedFaceId: string | null;
  emphasizedFaceId: string | null;
  onSelectFaceId: (faceId: string | null) => void;
  onHoverFaceId: (faceId: string | null) => void;
  onUnknownFace: (faceId: string) => void;
  canPrev: boolean;
  canNext: boolean;
  onNavigate: (delta: 1 | -1) => void;
  positionLabel: string;
  /** Chevrons and the position label. Swipe still calls `onNavigate`. */
  showNavigation?: boolean;
};

export function ReviewImage({
  assetId,
  alt,
  faces,
  selectedFaceId,
  emphasizedFaceId,
  onSelectFaceId,
  onHoverFaceId,
  onUnknownFace,
  canPrev,
  canNext,
  onNavigate,
  positionLabel,
  showNavigation = true,
}: ReviewImageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<ImageLayout | null>(null);
  const previewSrc = assetThumbnailPath(assetId, "preview");
  const originalSrc = assetOriginalPath(assetId);
  const [src, setSrc] = useState(previewSrc);
  const { scale, tx, ty, smooth, applySmooth } = useReviewImageZoom(
    viewportRef,
    assetId,
    onNavigate,
  );
  const framedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    setSrc(previewSrc);
    let cancelled = false;
    const probe = new window.Image();
    probe.onload = () => {
      if (!cancelled) setSrc(originalSrc);
    };
    probe.src = originalSrc;
    return () => {
      cancelled = true;
    };
  }, [assetId, originalSrc, previewSrc]);

  const measure = useCallback(() => {
    const container = viewportRef.current;
    const img = container?.querySelector("img");
    if (!container || !img || !img.naturalWidth) return;
    setLayout({
      containerW: container.clientWidth,
      containerH: container.clientHeight,
      naturalW: img.naturalWidth,
      naturalH: img.naturalHeight,
    });
  }, []);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  const imageRect =
    layout &&
    containedImageRect(
      layout.containerW,
      layout.containerH,
      layout.naturalW,
      layout.naturalH,
    );

  useEffect(() => {
    if (!layout) return;
    const rect = containedImageRect(
      layout.containerW,
      layout.containerH,
      layout.naturalW,
      layout.naturalH,
    );
    const frameKey = selectedFaceId
      ? `${selectedFaceId}:${layout.naturalW}x${layout.naturalH}`
      : "";
    if (framedKeyRef.current === frameKey) return;
    if (!selectedFaceId) {
      if (framedKeyRef.current) applySmooth(fitZoom());
      framedKeyRef.current = frameKey;
      return;
    }
    const face = faces.find((item) => item.id === selectedFaceId);
    if (!face) return;
    const box = faceBoxOnImage(face, layout.naturalW, layout.naturalH);
    if (!box) return;
    applySmooth(
      zoomToFace({
        containerW: layout.containerW,
        containerH: layout.containerH,
        imageRect: rect,
        box,
      }),
    );
    framedKeyRef.current = frameKey;
  }, [applySmooth, faces, layout, selectedFaceId]);

  return (
    <div className="relative h-full min-h-0 min-w-0 flex-1 bg-black">
      <div
        ref={viewportRef}
        className={cn(
          "absolute inset-0 overflow-hidden overscroll-none",
          scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-default",
        )}
        style={{ touchAction: "none" }}
      >
        <div
          className="relative h-full w-full will-change-transform"
          style={{
            transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
            transformOrigin: "center center",
            transition: smooth ? "transform 220ms ease-out" : undefined,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            draggable={false}
            className="h-full w-full select-none object-contain"
            onLoad={measure}
          />
        </div>
        {layout && imageRect && faces.length > 0 ? (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-visible">
            {faces.map((face) => {
              const box = faceBoxOnImage(
                face,
                layout.naturalW,
                layout.naturalH,
              );
              if (!box) return null;
              const fit = percentBoxToDisplayRect(box, imageRect);
              const rect = mapFitRectThroughZoom(
                fit,
                layout.containerW,
                layout.containerH,
                { scale, tx, ty },
              );
              const needsName = !face.person?.name?.trim();
              const label = personDisplayName(face.person, "Unknown");
              const active = emphasizedFaceId === face.id;
              const boxMotion = smooth
                ? "left 220ms ease-out, top 220ms ease-out, width 220ms ease-out, height 220ms ease-out"
                : undefined;
              return (
                <button
                  key={face.id}
                  type="button"
                  data-face-box
                  aria-label={face.person?.id ? label : "Unknown person"}
                  aria-pressed={active}
                  className={cn(
                    "pointer-events-auto absolute bg-transparent outline outline-2 -outline-offset-1",
                    active
                      ? "z-20 outline-amber-400"
                      : "z-10 outline-white/40 hover:outline-amber-300",
                  )}
                  style={{
                    left: rect.x,
                    top: rect.y,
                    width: rect.width,
                    height: rect.height,
                    transition: boxMotion,
                  }}
                  onMouseEnter={() => onHoverFaceId(face.id)}
                  onMouseLeave={() => onHoverFaceId(null)}
                  onClick={() => {
                    const selected = selectedFaceId === face.id;
                    onSelectFaceId(selected && !needsName ? null : face.id);
                    if (needsName) onUnknownFace(face.id);
                  }}
                >
                  {active ? (
                    <span className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 -translate-x-1/2 whitespace-nowrap rounded-sm bg-black/85 px-1.5 py-0.5 text-xs font-medium text-amber-200 shadow">
                      {label}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {showNavigation ? (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          disabled={!canPrev}
          aria-label="Previous photo"
          className="absolute left-2 top-1/2 z-40 size-11 -translate-y-1/2 bg-black/55 text-white shadow-md hover:bg-black/75 disabled:opacity-30"
          onClick={() => onNavigate(-1)}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ChevronLeft className="size-6" />
        </Button>
      ) : null}
      {showNavigation ? (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          disabled={!canNext}
          aria-label="Next photo"
          className="absolute right-2 top-1/2 z-40 size-11 -translate-y-1/2 bg-black/55 text-white shadow-md hover:bg-black/75 disabled:opacity-30"
          onClick={() => onNavigate(1)}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ChevronRight className="size-6" />
        </Button>
      ) : null}
      {showNavigation && positionLabel ? (
        <span className="pointer-events-none absolute bottom-2 left-1/2 z-40 -translate-x-1/2 rounded-md bg-black/55 px-2 py-0.5 text-xs tabular-nums text-white/90 shadow-md">
          {positionLabel}
        </span>
      ) : null}
    </div>
  );
}
