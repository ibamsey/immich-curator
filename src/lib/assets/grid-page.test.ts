import { describe, expect, it } from "vitest";
import type { GridAsset } from "@/lib/assets/grid-asset";
import { appendAssets, mergeQueryGroups, searchPageHasMore } from "./grid-page";

function asset(id: string): GridAsset {
  return {
    id,
    originalFileName: `${id}.jpg`,
    fileCreatedAt: "",
    localDateTime: "",
    updatedAt: "",
  };
}

describe("searchPageHasMore", () => {
  it("continues when the page is full and the total is larger", () => {
    expect(searchPageHasMore(100, 1, 100, 2500)).toBe(true);
  });

  it("stops on a short page once the reported total is reached", () => {
    expect(searchPageHasMore(50, 3, 100, 250)).toBe(false);
  });

  it("stops when an exact multiple fills the last page", () => {
    expect(searchPageHasMore(100, 2, 100, 200)).toBe(false);
  });

  it("treats a total equal to a full page as page-sized and asks for another", () => {
    expect(searchPageHasMore(100, 1, 100, 100)).toBe(true);
  });

  it("stops when a short page reports its own length as the total", () => {
    expect(searchPageHasMore(40, 2, 100, 40)).toBe(false);
  });

  it("stops on an empty page", () => {
    expect(searchPageHasMore(0, 2, 100, 0)).toBe(false);
  });
});

describe("appendAssets", () => {
  it("appends unseen assets and ignores ids already loaded", () => {
    const next = appendAssets([asset("a"), asset("b")], [asset("b"), asset("c")]);
    expect(next.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});

describe("mergeQueryGroups", () => {
  it("appends a repeated group key and keeps a new key after it", () => {
    const merged = mergeQueryGroups(
      [{ key: "2024-01-02", label: "2 Jan", assets: [asset("a")] }],
      [
        { key: "2024-01-02", label: "2 Jan", assets: [asset("b")] },
        { key: "2024-01-01", label: "1 Jan", assets: [asset("c")] },
      ],
    );
    expect(merged?.map((group) => group.key)).toEqual([
      "2024-01-02",
      "2024-01-01",
    ]);
    expect(merged?.[0]?.assets.map((item) => item.id)).toEqual(["a", "b"]);
    expect(merged?.[1]?.assets.map((item) => item.id)).toEqual(["c"]);
  });
});
