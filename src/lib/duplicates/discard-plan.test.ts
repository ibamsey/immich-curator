import { describe, expect, it } from "vitest";
import type { ImmichAssetFace, ImmichPerson, ImmichTag } from "@/lib/immich/types";
import {
  chooseKeeper,
  defaultKeepId,
  discardPlanFor,
  onlyOnThisCopy,
  planDuplicateDiscard,
  removalActionLabel,
  type DuplicateDiscardInput,
} from "@/lib/duplicates/discard-plan";

function person(id: string, name: string): ImmichPerson {
  return {
    id,
    name,
    birthDate: null,
    thumbnailPath: "",
    isHidden: false,
  };
}

function face(
  id: string,
  box: [number, number, number, number],
  personFace: ImmichPerson | null,
  size = 100,
): ImmichAssetFace {
  return {
    id,
    boundingBoxX1: box[0],
    boundingBoxY1: box[1],
    boundingBoxX2: box[2],
    boundingBoxY2: box[3],
    imageWidth: size,
    imageHeight: size,
    person: personFace,
  };
}

function tag(id: string, value: string): ImmichTag {
  return { id, name: value.split("/").at(-1) ?? value, value };
}

function asset(
  id: string,
  patch: Partial<DuplicateDiscardInput> = {},
): DuplicateDiscardInput {
  return {
    id,
    originalFileName: `${id}.jpg`,
    faces: [],
    albums: [],
    width: 100,
    height: 100,
    ...patch,
  };
}

describe("planDuplicateDiscard", () => {
  it("deletes when the removed file has no curated detail the kept file lacks", () => {
    const keep = asset("keep", {
      exifInfo: { description: "Same caption" },
      tags: [tag("pouch", "archive/bag/blue/pouch5"), tag("scan", "import/scanner/win-a")],
      faces: [face("k", [10, 10, 40, 40], person("p1", "Ada"))],
    });
    const remove = asset("remove", {
      exifInfo: { description: "Same caption" },
      tags: [tag("pouch", "archive/bag/blue/pouch5"), tag("scan2", "import/scanner/win-b")],
      faces: [face("r", [12, 11, 42, 41], person("p1", "Ada"))],
    });
    const plan = planDuplicateDiscard(keep, remove);
    expect(plan.needsMerge).toBe(false);
    expect(plan.summary).toEqual([]);
  });

  it("copies a description and catalogue tag the kept photo does not have", () => {
    const keep = asset("keep", {
      tags: [tag("scan", "import/scanner/win-a")],
    });
    const remove = asset("remove", {
      exifInfo: { description: "Geoff at the gate" },
      tags: [
        tag("pouch", "archive/bag/orange/pouch6"),
        tag("go", "{immich-go}/2026-11-19 19:23:06"),
      ],
    });
    const plan = planDuplicateDiscard(keep, remove);
    expect(plan.needsMerge).toBe(true);
    expect(plan.description).toBe("Geoff at the gate");
    expect(plan.tagIds).toEqual(["pouch"]);
    expect(plan.summary).toEqual([
      "Copy the description onto the kept photo",
      "Copy tags: archive/bag/orange/pouch6",
    ]);
  });

  it("joins two different descriptions and keeps the longer when one contains the other", () => {
    const joined = planDuplicateDiscard(
      asset("keep", { description: "Hello" }),
      asset("remove", { description: "World" }),
    );
    expect(joined.description).toBe("Hello\n\nWorld");

    const longer = planDuplicateDiscard(
      asset("keep", { description: "Hello" }),
      asset("remove", { description: "Hello there" }),
    );
    expect(longer.description).toBe("Hello there");

    const contained = planDuplicateDiscard(
      asset("keep", { description: "Hello there" }),
      asset("remove", { description: "Hello" }),
    );
    expect(contained.description).toBeNull();
    expect(contained.needsMerge).toBe(false);
  });

  it("assigns a named face onto an overlapping unnamed face", () => {
    const plan = planDuplicateDiscard(
      asset("keep", { faces: [face("k1", [10, 10, 50, 50], null)] }),
      asset("remove", { faces: [face("s1", [10, 10, 50, 50], person("p1", "Ada"))] }),
    );
    expect(plan.faceAssignments).toEqual([{ keeperFaceId: "k1", personId: "p1" }]);
    expect(plan.faceCreates).toEqual([]);
    expect(plan.summary).toEqual(["Copy named faces: Ada"]);
  });

  it("does not copy a person the kept photo already has", () => {
    const plan = planDuplicateDiscard(
      asset("keep", { faces: [face("k1", [10, 10, 40, 40], person("p1", "Ada"))] }),
      asset("remove", { faces: [face("s1", [70, 70, 95, 95], person("p1", "Ada"))] }),
    );
    expect(plan.needsMerge).toBe(false);
  });

  it("creates a face when the name does not overlap an unnamed box", () => {
    const plan = planDuplicateDiscard(
      asset("keep", { faces: [face("k1", [0, 0, 10, 10], person("p2", "Bob"))] }),
      asset("remove", { faces: [face("s1", [80, 80, 99, 99], person("p1", "Ada"))] }),
    );
    expect(plan.faceAssignments).toEqual([]);
    expect(plan.faceCreates).toHaveLength(1);
    expect(plan.faceCreates[0]?.personId).toBe("p1");
  });

  it("does not replace a different name on the overlapping face", () => {
    const plan = planDuplicateDiscard(
      asset("keep", { faces: [face("k1", [10, 10, 50, 50], person("p2", "Bob"))] }),
      asset("remove", { faces: [face("s1", [10, 10, 50, 50], person("p1", "Ada"))] }),
    );
    expect(plan.faceAssignments).toEqual([]);
    expect(plan.faceCreates).toHaveLength(1);
  });

  it("refuses a delete it cannot place a named face for", () => {
    const plan = planDuplicateDiscard(
      asset("keep", { width: undefined, height: undefined, faces: [] }),
      asset("remove", {
        faces: [face("s1", [10, 10, 40, 40], person("p1", "Ada"), 0)],
      }),
    );
    expect(plan.blockedReason).toMatch(/Ada/);
    expect(plan.needsMerge).toBe(true);
    expect(plan.faceCreates).toEqual([]);
  });

  it("copies favourite and a missing location, and does not clear either", () => {
    const gain = planDuplicateDiscard(
      asset("keep"),
      asset("remove", {
        isFavorite: true,
        exifInfo: { latitude: 50.4, longitude: -3.8 },
      }),
    );
    expect(gain.setFavorite).toBe(true);
    expect(gain.location).toEqual({ latitude: 50.4, longitude: -3.8 });

    const keepExisting = planDuplicateDiscard(
      asset("keep", {
        isFavorite: true,
        exifInfo: { latitude: 1, longitude: 2 },
      }),
      asset("remove", { exifInfo: { latitude: 9, longitude: 8 } }),
    );
    expect(keepExisting.setFavorite).toBe(false);
    expect(keepExisting.location).toBeNull();
    expect(keepExisting.summary).toEqual([
      "Locations differ; the kept photo's location is left as it is",
    ]);
  });

  it("adds albums the kept photo is not in", () => {
    const plan = planDuplicateDiscard(
      asset("keep", { albums: [{ id: "a", name: "Poundsgate" }] }),
      asset("remove", {
        albums: [
          { id: "a", name: "Poundsgate" },
          { id: "b", name: "Prints" },
        ],
      }),
    );
    expect(plan.copyAlbums).toBe(true);
    expect(plan.summary).toEqual(["Add to albums: Prints"]);
  });
});

describe("chooseKeeper", () => {
  it("prefers the suggested keep when that is not the file being removed", () => {
    const group = {
      assets: [asset("a"), asset("b"), asset("c")],
      suggestedKeepAssetIds: ["b"],
    };
    expect(defaultKeepId(group)).toBe("b");
    expect(chooseKeeper(group, "a")?.id).toBe("b");
    expect(chooseKeeper(group, "b")?.id).toBe("a");
    expect(discardPlanFor(group, "c")?.keepAssetId).toBe("b");
    expect(discardPlanFor(group, "b", "c")?.keepAssetId).toBe("c");
    expect(discardPlanFor(group, "b", "b")).toBeNull();
  });

  it("names the action as a copy onto the kept photo, or a plain delete", () => {
    const copy = planDuplicateDiscard(
      asset("keep"),
      asset("remove", { exifInfo: { description: "Caption" } }),
    );
    expect(removalActionLabel(copy)).toBe(
      "Copy onto the kept photo, then delete this file",
    );
    const plain = planDuplicateDiscard(asset("keep"), asset("remove"));
    expect(removalActionLabel(plain)).toBe("Delete this file");
  });
});

describe("onlyOnThisCopy", () => {
  it("names curated details the other copies do not have", () => {
    const rich = asset("rich", {
      exifInfo: { description: "Caption" },
      tags: [tag("au", "Australia"), tag("scan", "import/scanner/win-a")],
      faces: [face("f", [10, 10, 40, 40], person("p1", "Ada"))],
      albums: [{ id: "al", name: "Prints" }],
      isFavorite: true,
    });
    const poor = asset("poor", {
      tags: [tag("scan2", "{immich-go}/session")],
      faces: [face("g", [10, 10, 40, 40], null)],
    });
    expect(onlyOnThisCopy(rich, [poor])).toEqual([
      "description",
      "Ada",
      "Australia",
      "Prints",
      "favourite",
    ]);
    expect(onlyOnThisCopy(poor, [rich])).toEqual([]);
  });
});
