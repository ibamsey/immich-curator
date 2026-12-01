import { describe, expect, it } from "vitest";
import { applyScope, countsFromSelection } from "@/lib/deduction/scope";
import type { DeductionSnapshot, IndexedTreePerson } from "@/lib/deduction/types";

function person(
  partial: Pick<IndexedTreePerson, "handle" | "grampsId" | "displayName" | "surname"> &
    Partial<IndexedTreePerson>,
): IndexedTreePerson {
  return {
    given: [],
    otherSurnames: [],
    sex: "U",
    birthYear: null,
    deathYear: null,
    private: false,
    placeNames: [],
    familyHandles: [],
    parentFamilyHandles: [],
    eventHandles: [],
    ...partial,
  };
}

function snapshot(people: IndexedTreePerson[]): DeductionSnapshot {
  const treePeople = new Map(people.map((item) => [item.handle, item]));
  const treeByGrampsId = new Map(
    people.filter((item) => item.grampsId).map((item) => [item.grampsId, item.handle]),
  );
  return {
    indexedAt: "2026-11-21T00:00:00.000Z",
    assets: new Map(),
    faces: new Map(),
    immichPeople: new Map(),
    treePeople,
    treeByGrampsId,
    families: new Map(),
    events: new Map(),
    linksByImmich: new Map(),
    linksByHandle: new Map(),
    assetMedia: new Map(),
    albumAssetIds: new Map(),
  };
}

describe("applyScope", () => {
  const tree = snapshot([
    person({
      handle: "h-devon",
      grampsId: "I1",
      displayName: "Alice Devon",
      surname: "Bamsey",
      birthYear: 1910,
      deathYear: 1980,
      placeNames: ["Newton Abbot, Devon, England"],
    }),
    person({
      handle: "h-staffs",
      grampsId: "I2",
      displayName: "Bob Staffs",
      surname: "Bamsey",
      birthYear: 1912,
      deathYear: 1975,
      placeNames: ["Uttoxeter, Staffordshire, England"],
    }),
    person({
      handle: "h-early",
      grampsId: "I3",
      displayName: "Carol Early",
      surname: "Bamsey",
      birthYear: 1820,
      deathYear: 1890,
      placeNames: ["Newton Abbot, Devon, England"],
    }),
    person({
      handle: "h-unknown",
      grampsId: "I4",
      displayName: "Dana Unknown",
      surname: "Halliday",
      birthYear: 1920,
      deathYear: null,
      placeNames: [],
    }),
  ]);

  it("keeps people alive in the window whose places match, and those with unknown places", () => {
    const selection = applyScope(tree, {
      title: "South Devon 1900-1950",
      places: [{ name: "South Devon", includes: ["Devon"] }],
      dates: { from: 1900, to: 1950 },
    });
    expect([...selection.treeHandles].sort()).toEqual(["h-devon", "h-unknown"]);
    expect(countsFromSelection(tree, selection).treePeople).toBe(2);
  });

  it("filters by surname when families are set", () => {
    const selection = applyScope(tree, {
      title: "Halliday",
      families: [{ surname: "Halliday" }],
    });
    expect([...selection.treeHandles]).toEqual(["h-unknown"]);
  });
});
