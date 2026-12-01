import { describe, expect, it } from "vitest";
import { adjacentAssetId } from "@/lib/reviewer/album-nav";

describe("adjacentAssetId", () => {
  const ids = ["a", "b", "c"];

  it("returns the next and previous id", () => {
    expect(adjacentAssetId(ids, "b", 1)).toBe("c");
    expect(adjacentAssetId(ids, "b", -1)).toBe("a");
  });

  it("returns null at the ends or when missing", () => {
    expect(adjacentAssetId(ids, "a", -1)).toBeNull();
    expect(adjacentAssetId(ids, "c", 1)).toBeNull();
    expect(adjacentAssetId(ids, "z", 1)).toBeNull();
  });
});
