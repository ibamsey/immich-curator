import { describe, expect, it } from "vitest";
import type { DeductionContext } from "@/lib/deduction/context";
import {
  clusterUnknownFacesFromSnapshot,
  cosineDistance,
  findSimilarFacesFromSnapshot,
} from "@/lib/deduction/similar-faces";
import type { DeductionSnapshot, IndexedAsset, IndexedFace } from "@/lib/deduction/types";

function face(partial: Partial<IndexedFace> & Pick<IndexedFace, "faceId" | "assetId">): IndexedFace {
  return {
    personId: null,
    personName: null,
    unnamedCluster: false,
    source: "ml",
    box: { x1: 0, y1: 0, x2: 10, y2: 10 },
    imageWidth: 100,
    imageHeight: 100,
    widthPx: 10,
    ...partial,
  };
}

function asset(assetId: string, faceIds: string[]): IndexedAsset {
  return {
    assetId,
    fileName: `${assetId}.jpg`,
    description: "",
    tags: [],
    albumIds: [],
    widthPx: 100,
    heightPx: 100,
    printWidthMm: null,
    printHeightMm: null,
    fileCreatedAt: "2020-01-01T00:00:00.000Z",
    scanSession: "s",
    scanPosition: 0,
    faceIds,
    state: "partly-named",
  };
}

function ctx(faces: IndexedFace[], assets: IndexedAsset[]): DeductionContext {
  const faceMap = new Map(faces.map((item) => [item.faceId, item]));
  const assetMap = new Map(assets.map((item) => [item.assetId, item]));
  const snapshot: DeductionSnapshot = {
    indexedAt: "2026-11-21T00:00:00.000Z",
    assets: assetMap,
    faces: faceMap,
    immichPeople: new Map(),
    treePeople: new Map(),
    treeByGrampsId: new Map(),
    families: new Map(),
    events: new Map(),
    linksByImmich: new Map(),
    linksByHandle: new Map(),
    assetMedia: new Map(),
    albumAssetIds: new Map(),
  };
  return {
    snapshot,
    scope: null,
    selection: {
      assetIds: new Set(assetMap.keys()),
      faceIds: new Set(faceMap.keys()),
      immichPersonIds: new Set(),
      treeHandles: new Set(),
      familyHandles: new Set(),
    },
    ignoreScope: false,
  };
}

const query = face({
  faceId: "q",
  assetId: "photo-a",
  personId: "ned",
  personName: "Ned",
});
const samePersonOtherPhoto = face({
  faceId: "n2",
  assetId: "photo-b",
  personId: "ned",
  personName: "Ned",
});
const otherPersonSamePhoto = face({
  faceId: "o",
  assetId: "photo-a",
  personId: "ann",
  personName: "Ann",
});
const isolated = face({ faceId: "i", assetId: "photo-c" });
const namedFar = face({
  faceId: "f",
  assetId: "photo-d",
  personId: "bob",
  personName: "Bob",
});
const manual = face({
  faceId: "m",
  assetId: "photo-e",
  source: "manual",
  personId: "ned",
  personName: "Ned",
});

const photoA = asset("photo-a", ["q", "o"]);
const photoB = asset("photo-b", ["n2"]);
const photoC = asset("photo-c", ["i"]);
const photoD = asset("photo-d", ["f"]);
const photoE = asset("photo-e", ["m"]);

const hits = [
  { faceId: "n2", distance: 0.2 },
  { faceId: "o", distance: 0.3 },
  { faceId: "i", distance: 0.4 },
  { faceId: "f", distance: 0.5 },
];

describe("findSimilarFacesFromSnapshot", () => {
  const snapshot = ctx(
    [query, samePersonOtherPhoto, otherPersonSamePhoto, isolated, namedFar, manual],
    [photoA, photoB, photoC, photoD, photoE],
  );

  it("refuses a manual face", () => {
    expect(() =>
      findSimilarFacesFromSnapshot(snapshot, { faceId: "m" }, hits),
    ).toThrow(/manual face/);
  });

  it("excludes faces on the same photograph by default", () => {
    const result = findSimilarFacesFromSnapshot(snapshot, { faceId: "q" }, hits);
    expect(result.faces.map((item) => item.faceId)).toEqual(["n2", "i", "f"]);
  });

  it("onlyIsolated drops named people", () => {
    const result = findSimilarFacesFromSnapshot(
      snapshot,
      { faceId: "q", onlyIsolated: true },
      hits,
    );
    expect(result.faces.map((item) => item.faceId)).toEqual(["i"]);
  });
});

describe("clusterUnknownFacesFromSnapshot", () => {
  it("groups two close isolated embeddings and leaves a far face unclustered", () => {
    const a = face({ faceId: "a", assetId: "p1" });
    const b = face({ faceId: "b", assetId: "p2" });
    const c = face({ faceId: "c", assetId: "p3" });
    const named = face({
      faceId: "named",
      assetId: "p4",
      personId: "ned",
      personName: "Ned",
    });
    const snapshot = ctx(
      [a, b, c, named],
      [asset("p1", ["a"]), asset("p2", ["b"]), asset("p3", ["c"]), asset("p4", ["named"])],
    );
    const result = clusterUnknownFacesFromSnapshot(
      snapshot,
      { maxDistance: 0.2, minFaces: 2 },
      [
        { faceId: "a", embedding: [1, 0, 0] },
        { faceId: "b", embedding: [0.98, 0.02, 0] },
        { faceId: "c", embedding: [0, 1, 0] },
        { faceId: "named", embedding: [1, 0, 0] },
      ],
    );
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].count).toBe(2);
    expect(result.clusters[0].members.map((m) => m.faceId).sort()).toEqual(["a", "b"]);
    expect(result.unclustered).toBe(1);
    expect(cosineDistance([1, 0, 0], [0, 1, 0])).toBeCloseTo(1);
  });
});
