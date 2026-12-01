export const REVIEW_FIT_SCALE = 1;
export const REVIEW_MIN_SCALE = 1;
export const REVIEW_MAX_SCALE = 12;
export const REVIEW_ZOOM_FACTOR = 1.08;
/** Selected face occupies this fraction of the photo pane (area). */
export const REVIEW_FACE_AREA_FRACTION = 1 / 5;

export type ZoomState = {
  scale: number;
  tx: number;
  ty: number;
};

export type Point = {
  x: number;
  y: number;
};

export function clampReviewScale(scale: number): number {
  if (!Number.isFinite(scale)) return REVIEW_FIT_SCALE;
  return Math.min(REVIEW_MAX_SCALE, Math.max(REVIEW_MIN_SCALE, scale));
}

export function fitZoom(): ZoomState {
  return { scale: REVIEW_FIT_SCALE, tx: 0, ty: 0 };
}

export function snapFit(state: ZoomState): ZoomState {
  if (state.scale <= REVIEW_MIN_SCALE + 1e-4) return fitZoom();
  return state;
}

export function pointerDistance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Zoom around a cursor/pinch point. Offsets are from the CSS transform origin
 * (viewport centre), matching `translate(tx, ty) scale(s)` on a full-size layer.
 */
export function zoomAt(
  state: ZoomState,
  nextScale: number,
  offsetFromCenterX: number,
  offsetFromCenterY: number,
): ZoomState {
  const prev = state.scale;
  const scale = clampReviewScale(nextScale);
  if (prev <= 0) return snapFit({ scale, tx: state.tx, ty: state.ty });
  const ratio = scale / prev;
  return snapFit({
    scale,
    tx: state.tx + offsetFromCenterX * (1 - ratio),
    ty: state.ty + offsetFromCenterY * (1 - ratio),
  });
}

export function zoomByWheel(
  state: ZoomState,
  delta: number,
  offsetFromCenterX: number,
  offsetFromCenterY: number,
): ZoomState {
  if (delta === 0) return state;
  const factor = delta < 0 ? REVIEW_ZOOM_FACTOR : 1 / REVIEW_ZOOM_FACTOR;
  return zoomAt(
    state,
    state.scale * factor,
    offsetFromCenterX,
    offsetFromCenterY,
  );
}

export type PinchStart = ZoomState & {
  dist: number;
  midX: number;
  midY: number;
};

/** Two-finger pinch: scale by distance ratio and keep the midpoint under the fingers. */
export function pinchZoom(
  start: PinchStart,
  dist: number,
  midX: number,
  midY: number,
  centerX: number,
  centerY: number,
): ZoomState {
  if (start.dist <= 0) return snapFit(start);
  const zoomed = zoomAt(
    { scale: start.scale, tx: start.tx, ty: start.ty },
    start.scale * (dist / start.dist),
    start.midX - centerX,
    start.midY - centerY,
  );
  if (zoomed.scale <= REVIEW_MIN_SCALE + 1e-4) return fitZoom();
  return {
    scale: zoomed.scale,
    tx: zoomed.tx + (midX - start.midX),
    ty: zoomed.ty + (midY - start.midY),
  };
}

export type FaceBoxPercent = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type ImageRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Zoom and pan so `box` (percent of the letterboxed image) is centred and
 * occupies about {@link REVIEW_FACE_AREA_FRACTION} of the viewport.
 */
export function zoomToFace(input: {
  containerW: number;
  containerH: number;
  imageRect: ImageRect;
  box: FaceBoxPercent;
}): ZoomState {
  const { containerW, containerH, imageRect, box } = input;
  if (!containerW || !containerH || !imageRect.width || !imageRect.height) {
    return fitZoom();
  }
  const faceW = (box.width / 100) * imageRect.width;
  const faceH = (box.height / 100) * imageRect.height;
  if (faceW <= 0 || faceH <= 0) return fitZoom();

  const targetArea = REVIEW_FACE_AREA_FRACTION * containerW * containerH;
  const scale = clampReviewScale(Math.sqrt(targetArea / (faceW * faceH)));
  const faceCx =
    imageRect.x + ((box.left + box.width / 2) / 100) * imageRect.width;
  const faceCy =
    imageRect.y + ((box.top + box.height / 2) / 100) * imageRect.height;
  return {
    scale,
    tx: -(faceCx - containerW / 2) * scale,
    ty: -(faceCy - containerH / 2) * scale,
  };
}

/**
 * Map a rectangle from fitted-image layout space through the same
 * `translate(tx, ty) scale(s)` (origin at the viewport centre) used on the photo.
 * Overlays drawn with this rect stay aligned while stroke/font stay in CSS pixels.
 */
export function mapFitRectThroughZoom(
  rect: ImageRect,
  containerW: number,
  containerH: number,
  zoom: ZoomState,
): ImageRect {
  const cx = containerW / 2;
  const cy = containerH / 2;
  const s = zoom.scale;
  return {
    x: (rect.x - cx) * s + cx + zoom.tx,
    y: (rect.y - cy) * s + cy + zoom.ty,
    width: rect.width * s,
    height: rect.height * s,
  };
}

export const REVIEW_SWIPE_THRESHOLD_PX = 56;

/** Finger moved left → next photo; right → previous. Null if it was a tap or vertical drag. */
export function swipePhotoDelta(
  dx: number,
  dy: number,
  thresholdPx = REVIEW_SWIPE_THRESHOLD_PX,
): 1 | -1 | null {
  if (Math.abs(dx) < thresholdPx) return null;
  if (Math.abs(dx) < Math.abs(dy) * 1.25) return null;
  return dx < 0 ? 1 : -1;
}
