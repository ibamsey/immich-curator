import { describe, expect, it } from "vitest";
import { ageOverlaps, aliveInWindow, weightedCooccurrence } from "@/lib/deduction/tree-logic";

describe("aliveInWindow", () => {
  it("eliminates someone born after the window", () => {
    expect(aliveInWindow(1920, 1980, 1900, 1910).pass).toBe(false);
  });
  it("keeps someone with unknown dates", () => {
    const result = aliveInWindow(null, null, 1900, 1910);
    expect(result.pass).toBe(true);
    expect(result.unknown).toBe(true);
  });
});

describe("ageOverlaps", () => {
  it("allows the default five-year tolerance", () => {
    expect(ageOverlaps({ min: 20, max: 30 }, { min: 32, max: 34 })).toBe(true);
  });
});

describe("weightedCooccurrence", () => {
  it("uses 1/(n-1) so a large group does not dominate", () => {
    expect(weightedCooccurrence(2)).toBe(1);
    expect(weightedCooccurrence(35)).toBeCloseTo(1 / 34);
  });
});
