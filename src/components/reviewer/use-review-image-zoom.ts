"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  fitZoom,
  midpoint,
  pinchZoom,
  pointerDistance,
  swipePhotoDelta,
  zoomAt,
  zoomByWheel,
  type PinchStart,
  type Point,
  type ZoomState,
} from "@/lib/reviewer/image-zoom";

type SafariGestureEvent = Event & {
  scale: number;
  clientX: number;
  clientY: number;
};

function isFaceBox(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("[data-face-box]"));
}

function viewportCenter(el: HTMLElement): Point {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function touchPoint(touch: Touch): Point {
  return { x: touch.clientX, y: touch.clientY };
}

function pinchFromTouches(
  current: ZoomState,
  a: Touch,
  b: Touch,
): PinchStart {
  const pa = touchPoint(a);
  const pb = touchPoint(b);
  const mid = midpoint(pa, pb);
  return {
    scale: current.scale,
    tx: current.tx,
    ty: current.ty,
    dist: pointerDistance(pa, pb),
    midX: mid.x,
    midY: mid.y,
  };
}

export function useReviewImageZoom(
  viewportRef: RefObject<HTMLDivElement | null>,
  assetId: string,
  onSwipePhoto?: (delta: 1 | -1) => void,
) {
  const onSwipePhotoRef = useRef(onSwipePhoto);
  onSwipePhotoRef.current = onSwipePhoto;
  const [state, setState] = useState<ZoomState>(fitZoom);
  const [smooth, setSmooth] = useState(false);
  const stateRef = useRef(state);
  const smoothTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  stateRef.current = state;

  const apply = useCallback((next: ZoomState, opts?: { smooth?: boolean }) => {
    stateRef.current = next;
    setState(next);
    if (opts?.smooth) {
      setSmooth(true);
      if (smoothTimerRef.current) clearTimeout(smoothTimerRef.current);
      smoothTimerRef.current = setTimeout(() => setSmooth(false), 280);
    } else {
      setSmooth(false);
    }
  }, []);

  const applySmooth = useCallback(
    (next: ZoomState) => apply(next, { smooth: true }),
    [apply],
  );

  useEffect(() => {
    return () => {
      if (smoothTimerRef.current) clearTimeout(smoothTimerRef.current);
    };
  }, []);

  useEffect(() => {
    apply(fitZoom());
  }, [assetId, apply]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    let pinch: PinchStart | null = null;
    let touchPan:
      | { startX: number; startY: number; startTx: number; startTy: number }
      | null = null;
    let mousePan:
      | { startX: number; startY: number; startTx: number; startTy: number }
      | null = null;
    let swipe:
      | { startX: number; startY: number; lastX: number; lastY: number }
      | null = null;
    let gestureBase: ZoomState | null = null;

    const applyPinchFromTouches = (a: Touch, b: Touch) => {
      if (!pinch) return;
      const pa = touchPoint(a);
      const pb = touchPoint(b);
      const mid = midpoint(pa, pb);
      const center = viewportCenter(el);
      apply(
        pinchZoom(
          pinch,
          pointerDistance(pa, pb),
          mid.x,
          mid.y,
          center.x,
          center.y,
        ),
      );
    };

    const onWheel = (e: WheelEvent) => {
      let delta =
        Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0 && e.deltaZ !== 0) delta = e.deltaZ;
      if (delta === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const center = viewportCenter(el);
      apply(
        zoomByWheel(
          stateRef.current,
          delta,
          e.clientX - center.x,
          e.clientY - center.y,
        ),
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        pinch = pinchFromTouches(stateRef.current, e.touches[0]!, e.touches[1]!);
        touchPan = null;
        swipe = null;
        return;
      }
      pinch = null;
      const t = e.touches[0];
      if (!t) return;
      if (stateRef.current.scale > 1) {
        swipe = null;
        if (!isFaceBox(e.target)) {
          touchPan = {
            startX: t.clientX,
            startY: t.clientY,
            startTx: stateRef.current.tx,
            startTy: stateRef.current.ty,
          };
        }
        return;
      }
      touchPan = null;
      swipe = {
        startX: t.clientX,
        startY: t.clientY,
        lastX: t.clientX,
        lastY: t.clientY,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        if (!pinch) {
          pinch = pinchFromTouches(
            stateRef.current,
            e.touches[0]!,
            e.touches[1]!,
          );
        }
        applyPinchFromTouches(e.touches[0]!, e.touches[1]!);
        return;
      }
      if (e.touches.length === 1 && touchPan && stateRef.current.scale > 1) {
        e.preventDefault();
        const t = e.touches[0]!;
        apply({
          scale: stateRef.current.scale,
          tx: touchPan.startTx + (t.clientX - touchPan.startX),
          ty: touchPan.startTy + (t.clientY - touchPan.startY),
        });
        return;
      }
      if (e.touches.length === 1 && swipe && stateRef.current.scale <= 1) {
        const t = e.touches[0]!;
        swipe.lastX = t.clientX;
        swipe.lastY = t.clientY;
        if (Math.abs(t.clientX - swipe.startX) > 10) e.preventDefault();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        pinch = pinchFromTouches(stateRef.current, e.touches[0]!, e.touches[1]!);
        touchPan = null;
        swipe = null;
        return;
      }
      pinch = null;
      if (swipe && e.touches.length === 0) {
        const delta = swipePhotoDelta(
          swipe.lastX - swipe.startX,
          swipe.lastY - swipe.startY,
        );
        swipe = null;
        touchPan = null;
        if (delta) {
          e.preventDefault();
          onSwipePhotoRef.current?.(delta);
        }
        return;
      }
      swipe = null;
      if (e.touches.length === 1 && stateRef.current.scale > 1) {
        const t = e.touches[0]!;
        touchPan = {
          startX: t.clientX,
          startY: t.clientY,
          startTx: stateRef.current.tx,
          startTy: stateRef.current.ty,
        };
        return;
      }
      touchPan = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (e.button !== 0) return;
      if (isFaceBox(e.target)) return;
      if (stateRef.current.scale <= 1) return;
      mousePan = {
        startX: e.clientX,
        startY: e.clientY,
        startTx: stateRef.current.tx,
        startTy: stateRef.current.ty,
      };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!mousePan) return;
      apply({
        scale: stateRef.current.scale,
        tx: mousePan.startTx + (e.clientX - mousePan.startX),
        ty: mousePan.startTy + (e.clientY - mousePan.startY),
      });
    };

    const onPointerUp = () => {
      mousePan = null;
    };

    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureBase = { ...stateRef.current };
    };

    const onGestureChange = (e: Event) => {
      e.preventDefault();
      if (pinch || !gestureBase) return;
      const ge = e as SafariGestureEvent;
      if (!Number.isFinite(ge.scale) || ge.scale <= 0) return;
      const center = viewportCenter(el);
      apply(
        zoomAt(
          gestureBase,
          gestureBase.scale * ge.scale,
          ge.clientX - center.x,
          ge.clientY - center.y,
        ),
      );
    };

    const onGestureEnd = (e: Event) => {
      e.preventDefault();
      gestureBase = null;
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    const onTouchCancel = () => {
      pinch = null;
      touchPan = null;
      swipe = null;
    };

    el.addEventListener("touchend", onTouchEnd, { passive: false });
    el.addEventListener("touchcancel", onTouchCancel);
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);
    el.addEventListener("gesturestart", onGestureStart, { passive: false });
    el.addEventListener("gesturechange", onGestureChange, { passive: false });
    el.addEventListener("gestureend", onGestureEnd, { passive: false });

    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchCancel);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
      el.removeEventListener("gestureend", onGestureEnd);
    };
  }, [apply, viewportRef]);

  return { ...state, smooth, applySmooth };
}
