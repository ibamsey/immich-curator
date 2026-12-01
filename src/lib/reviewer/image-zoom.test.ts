import { describe, expect, it } from "vitest";
import {
  REVIEW_FACE_AREA_FRACTION,
  REVIEW_FIT_SCALE,
  REVIEW_MAX_SCALE,
  REVIEW_MIN_SCALE,
  REVIEW_ZOOM_FACTOR,
  clampReviewScale,
  mapFitRectThroughZoom,
  pinchZoom,
  pointerDistance,
  swipePhotoDelta,
  zoomAt,
  zoomByWheel,
  zoomToFace,
} from "@/lib/reviewer/image-zoom";

describe("clampReviewScale", () => {
  it("keeps the fitted photo as the minimum", () => {
    expect(clampReviewScale(0.2)).toBe(REVIEW_MIN_SCALE);
    expect(clampReviewScale(REVIEW_MAX_SCALE + 4)).toBe(REVIEW_MAX_SCALE);
  });
});

describe("zoomAt", () => {
  it("zooms toward a point offset from centre", () => {
    const next = zoomAt({ scale: 1, tx: 0, ty: 0 }, 2, 100, 0);
    expect(next.scale).toBe(2);
    expect(next.tx).toBeCloseTo(-100);
    expect(next.ty).toBe(0);
  });

  it("clears pan when returning to fit", () => {
    const next = zoomAt({ scale: 2, tx: -80, ty: 40 }, 1, 10, 10);
    expect(next).toEqual({ scale: REVIEW_FIT_SCALE, tx: 0, ty: 0 });
  });
});

describe("zoomByWheel", () => {
  it("zooms in on negative delta (wheel up / pinch out)", () => {
    const next = zoomByWheel({ scale: 1, tx: 0, ty: 0 }, -80, 0, 0);
    expect(next.scale).toBeCloseTo(REVIEW_ZOOM_FACTOR);
  });
});

describe("pinchZoom", () => {
  it("scales by the finger-distance ratio", () => {
    const next = pinchZoom(
      { scale: 1, tx: 0, ty: 0, dist: 100, midX: 400, midY: 300 },
      200,
      400,
      300,
      400,
      300,
    );
    expect(next.scale).toBe(2);
    expect(next.tx).toBe(0);
    expect(next.ty).toBe(0);
  });

  it("follows the midpoint", () => {
    const next = pinchZoom(
      { scale: 2, tx: 0, ty: 0, dist: 100, midX: 400, midY: 300 },
      100,
      420,
      300,
      400,
      300,
    );
    expect(next.scale).toBe(2);
    expect(next.tx).toBeCloseTo(20);
  });
});

describe("pointerDistance", () => {
  it("is the hypot of the two points", () => {
    expect(pointerDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe("zoomToFace", () => {
  const imageRect = { x: 0, y: 0, width: 1000, height: 1000 };

  it("scales so the face area is about one fifth of the pane", () => {
    const next = zoomToFace({
      containerW: 1000,
      containerH: 1000,
      imageRect,
      box: { left: 45, top: 45, width: 10, height: 10 },
    });
    const faceAreaAtFit = 100 * 100;
    const expected = Math.sqrt(
      (REVIEW_FACE_AREA_FRACTION * 1000 * 1000) / faceAreaAtFit,
    );
    expect(next.scale).toBeCloseTo(expected);
    expect(next.tx).toBeCloseTo(0);
    expect(next.ty).toBeCloseTo(0);
  });

  it("centres an off-centre face", () => {
    const next = zoomToFace({
      containerW: 1000,
      containerH: 1000,
      imageRect,
      box: { left: 0, top: 0, width: 10, height: 10 },
    });
    expect(next.tx).toBeCloseTo(450 * next.scale);
    expect(next.ty).toBeCloseTo(450 * next.scale);
  });
});

describe("mapFitRectThroughZoom", () => {
  it("is a no-op at fit", () => {
    const rect = { x: 10, y: 20, width: 30, height: 40 };
    expect(
      mapFitRectThroughZoom(rect, 400, 300, { scale: 1, tx: 0, ty: 0 }),
    ).toEqual(rect);
  });

  it("scales a centred box around the viewport centre", () => {
    const mapped = mapFitRectThroughZoom(
      { x: 150, y: 150, width: 100, height: 100 },
      400,
      400,
      { scale: 2, tx: 0, ty: 0 },
    );
    expect(mapped.x).toBeCloseTo(100);
    expect(mapped.y).toBeCloseTo(100);
    expect(mapped.width).toBeCloseTo(200);
    expect(mapped.height).toBeCloseTo(200);
  });
});

describe("swipePhotoDelta", () => {
  it("treats a left swipe as next and a right swipe as previous", () => {
    expect(swipePhotoDelta(-80, 4)).toBe(1);
    expect(swipePhotoDelta(80, -3)).toBe(-1);
  });

  it("ignores taps and mostly-vertical drags", () => {
    expect(swipePhotoDelta(-20, 0)).toBeNull();
    expect(swipePhotoDelta(-80, 90)).toBeNull();
  });
});
