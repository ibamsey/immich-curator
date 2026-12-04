"use client";

import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { FileText } from "lucide-react";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import {
  TRANSCRIPT_FIELD_LABELS,
  transcriptMessageText,
  type TranscriptSections,
} from "@/lib/postcards/sections";
import { cn } from "@/lib/utils";

const POPUP_W = 320;
const POPUP_H = 240;
const POPUP_GAP = 8;
const TEXT_W = 360;
const TEXT_H = 280;
const SECTIONS_W = 420;
const SECTIONS_H = 560;

/** Row height for a fit-width grid. Every tile uses this height. */
export const FIT_ROW_PX = 160;
const FIT_PAD_PX = 4;
const MIN_ASPECT = 0.45;
const MAX_ASPECT = 2.6;

type SizedTile = {
  width?: number;
  height?: number;
  exifInfo?: {
    exifImageWidth?: number | null;
    imageWidth?: number | null;
    exifImageHeight?: number | null;
    imageHeight?: number | null;
  } | null;
};

type NamedThumb = {
  id: string;
  originalFileName: string;
};

function pixelSize(asset: SizedTile): { width: number; height: number } | null {
  const width =
    asset.width ??
    asset.exifInfo?.exifImageWidth ??
    asset.exifInfo?.imageWidth;
  const height =
    asset.height ??
    asset.exifInfo?.exifImageHeight ??
    asset.exifInfo?.imageHeight;
  if (!width || !height) return null;
  return { width, height };
}

export function tileWidthPx(aspect: number): number {
  const clamped = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
  const contentHeight = FIT_ROW_PX - FIT_PAD_PX * 2;
  return Math.round(contentHeight * clamped + FIT_PAD_PX * 2);
}

/** Tile width from metadata, or a square until the preview reports its size. */
export function fitTileWidthPx(asset: SizedTile | null | undefined): number {
  const size = asset ? pixelSize(asset) : null;
  return tileWidthPx(size ? size.width / size.height : 1);
}

function applyFitWidth(tile: HTMLElement, width: number, height: number) {
  if (!width || !height) return;
  tile.style.width = `${tileWidthPx(width / height)}px`;
}

function onFitLoad(event: SyntheticEvent<HTMLImageElement>) {
  const tile = event.currentTarget.closest("[role=listitem]");
  if (tile instanceof HTMLElement) {
    applyFitWidth(
      tile,
      event.currentTarget.naturalWidth,
      event.currentTarget.naturalHeight,
    );
  }
}

function placeBeside(rect: DOMRect, width: number, height: number): { left: number; top: number } {
  let left = rect.right + POPUP_GAP;
  if (left + width > window.innerWidth - POPUP_GAP) left = rect.left - width - POPUP_GAP;
  if (left < POPUP_GAP) left = POPUP_GAP;
  if (left + width > window.innerWidth - POPUP_GAP) {
    left = Math.max(POPUP_GAP, window.innerWidth - width - POPUP_GAP);
  }
  let top = rect.top;
  const maxTop = window.innerHeight - height - POPUP_GAP;
  if (top > maxTop) top = Math.max(POPUP_GAP, maxTop);
  if (top < POPUP_GAP) top = POPUP_GAP;
  return { left, top };
}

function popupOrigin(rect: DOMRect): { left: number; top: number } {
  let left = rect.right - POPUP_W;
  let top = rect.top - POPUP_H - POPUP_GAP;
  const maxLeft = window.innerWidth - POPUP_W - POPUP_GAP;
  const maxTop = window.innerHeight - POPUP_H - POPUP_GAP;
  if (left < POPUP_GAP) left = POPUP_GAP;
  if (left > maxLeft) left = Math.max(POPUP_GAP, maxLeft);
  if (top < POPUP_GAP) top = rect.bottom + POPUP_GAP;
  if (top > maxTop) top = Math.max(POPUP_GAP, maxTop);
  return { left, top };
}

function TranscriptIcon({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute top-1.5 z-10 flex size-6 items-center justify-center rounded-sm border border-background bg-background/90 text-foreground shadow-md",
        className ?? "left-1.5",
      )}
      title="Transcript"
    >
      <FileText className="size-3.5" aria-hidden />
    </span>
  );
}

/** Picture thumbnail. Hovering it shows a larger preview in front of the grid. */
function PictureThumb({ assetId }: { assetId: string }) {
  const thumbRef = useRef<HTMLImageElement>(null);
  const [popup, setPopup] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    if (!popup) return;
    const hide = () => setPopup(null);
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [popup]);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={thumbRef}
        src={assetThumbnailPath(assetId)}
        alt=""
        aria-hidden
        loading="lazy"
        className="absolute bottom-1.5 right-1.5 z-10 size-11 rounded-sm border border-background object-cover shadow-md"
        onMouseEnter={() => {
          const rect = thumbRef.current?.getBoundingClientRect();
          if (rect) setPopup(popupOrigin(rect));
        }}
        onMouseLeave={() => setPopup(null)}
      />
      {popup
        ? createPortal(
            <div
              className="pointer-events-none fixed z-[80] overflow-hidden rounded-md border border-border bg-muted shadow-xl"
              style={{
                left: popup.left,
                top: popup.top,
                width: POPUP_W,
                height: POPUP_H,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetThumbnailPath(assetId)}
                alt=""
                className="size-full object-contain"
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/**
 * The image inside a grid tile. A postcard pair shows the writing side, with
 * the picture as a thumbnail in the bottom right. `children` render only on a
 * single image (Explore face boxes).
 */
export function TileImages({
  asset,
  writingMate,
  fitImageWidth,
  transcript = null,
  transcriptPopup = "message",
  transcriptIconClassName,
  children,
}: {
  asset: NamedThumb;
  writingMate?: NamedThumb | null;
  fitImageWidth: boolean;
  /** Stored transcript for this postcard. */
  transcript?: TranscriptSections | null;
  /**
   * Hover text. `message` is the message section only. `sections` lists every
   * stored field. Explore uses the message; the reviewer lists every field.
   */
  transcriptPopup?: "message" | "sections";
  /** Extra placement for the transcript mark, e.g. clear of a selection tick. */
  transcriptIconClassName?: string;
  children?: ReactNode;
}) {
  const message = transcript ? transcriptMessageText(transcript) : null;
  const sectionsPopup = transcriptPopup === "sections" && transcript != null;
  const [messagePopup, setMessagePopup] = useState<{ left: number; top: number } | null>(
    null,
  );
  const popupRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hideTimer.current != null) window.clearTimeout(hideTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!messagePopup) return;
    const hide = (event: Event) => {
      const node = popupRef.current;
      if (node && event.target instanceof Node && node.contains(event.target)) return;
      setMessagePopup(null);
    };
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [messagePopup]);

  const cancelHide = () => {
    if (hideTimer.current != null) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
  };
  const scheduleHide = () => {
    cancelHide();
    hideTimer.current = window.setTimeout(() => setMessagePopup(null), 160);
  };

  const frame = cn(
    "absolute",
    fitImageWidth
      ? "inset-1"
      : "inset-0 transition-transform group-hover:scale-[1.02]",
  );
  const imgClass = cn(
    "size-full",
    fitImageWidth ? "object-contain" : "object-cover",
  );
  const onLoad = fitImageWidth ? onFitLoad : undefined;
  const showMessage = (event: { currentTarget: Element }) => {
    cancelHide();
    const tile = event.currentTarget.closest("[role=listitem]");
    if (!(tile instanceof HTMLElement)) return;
    const width = sectionsPopup ? SECTIONS_W : TEXT_W;
    const height = sectionsPopup
      ? Math.min(SECTIONS_H, window.innerHeight - POPUP_GAP * 2)
      : TEXT_H;
    setMessagePopup(placeBeside(tile.getBoundingClientRect(), width, height));
  };
  const messagePopupNode =
    transcript && messagePopup && (sectionsPopup || message)
      ? createPortal(
          <div
            ref={popupRef}
            className={cn(
              "fixed z-[80] rounded-md border border-border bg-background p-3 shadow-xl",
              sectionsPopup
                ? "overflow-y-auto"
                : "pointer-events-none overflow-hidden",
            )}
            style={{
              left: messagePopup.left,
              top: messagePopup.top,
              width: sectionsPopup ? SECTIONS_W : TEXT_W,
              height: sectionsPopup
                ? Math.min(SECTIONS_H, window.innerHeight - POPUP_GAP * 2)
                : TEXT_H,
            }}
            onMouseEnter={sectionsPopup ? cancelHide : undefined}
            onMouseLeave={sectionsPopup ? scheduleHide : undefined}
          >
            {sectionsPopup ? (
              <div className="space-y-3">
                {TRANSCRIPT_FIELD_LABELS.map((field) => (
                  <div key={field.key}>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {field.label}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                      {transcript[field.key]}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Message
                </p>
                <p className="mt-2 overflow-hidden whitespace-pre-wrap text-sm">{message}</p>
              </>
            )}
          </div>,
          document.body,
        )
      : null;

  if (writingMate) {
    return (
      <div className={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assetThumbnailPath(writingMate.id)}
          alt={writingMate.originalFileName}
          loading="lazy"
          className={imgClass}
          onLoad={onLoad}
        />
        {sectionsPopup || message ? (
          <span
            className="absolute inset-0"
            onMouseEnter={showMessage}
            onMouseLeave={sectionsPopup ? scheduleHide : () => setMessagePopup(null)}
          />
        ) : null}
        {transcript ? (
          <TranscriptIcon className={transcriptIconClassName} />
        ) : null}
        <PictureThumb assetId={asset.id} />
        {messagePopupNode}
      </div>
    );
  }

  return (
    <div className={frame}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={assetThumbnailPath(asset.id)}
        alt={asset.originalFileName}
        loading="lazy"
        className={imgClass}
        onLoad={onLoad}
        onMouseEnter={sectionsPopup || message ? showMessage : undefined}
        onMouseLeave={
          sectionsPopup ? scheduleHide : message ? () => setMessagePopup(null) : undefined
        }
      />
      {transcript ? (
        <TranscriptIcon className={transcriptIconClassName} />
      ) : null}
      {children}
      {messagePopupNode}
    </div>
  );
}
