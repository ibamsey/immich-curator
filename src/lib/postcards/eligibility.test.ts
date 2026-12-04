import { describe, expect, it } from "vitest";
import { partitionPostcardSelection } from "./eligibility";

const picture = {
  id: "pic",
  originalFileName: "card_2026-12-02_21-45-50_f.jpg",
};
const writing = {
  id: "wri",
  originalFileName: "card_2026-12-02_21-45-50_r.jpg",
};
const pairId = "2026-12-02_21-45-50";

describe("partitionPostcardSelection", () => {
  it("maps a picture tile to the writing side", () => {
    const result = partitionPostcardSelection({
      selectedIds: [picture.id],
      assets: [picture, writing],
      attempts: [],
      transcribedPairIds: new Set(),
    });
    expect(result.eligible).toEqual([
      {
        pairId,
        assetId: writing.id,
        attempt: 1,
        requestId: `${pairId}-r-pass1-a1`,
      },
    ]);
  });

  it("skips a transcribed pair", () => {
    const result = partitionPostcardSelection({
      selectedIds: [picture.id],
      assets: [picture, writing],
      attempts: [],
      transcribedPairIds: new Set([pairId]),
    });
    expect(result.eligible).toEqual([]);
    expect(result.skippedTranscribed).toEqual([pairId]);
  });

  it("skips a pair whose latest attempt is still submitted", () => {
    const result = partitionPostcardSelection({
      selectedIds: [writing.id],
      assets: [writing],
      attempts: [{ pairId, attempt: 1, status: "submitted" }],
      transcribedPairIds: new Set(),
    });
    expect(result.eligible).toEqual([]);
    expect(result.skippedSubmitted).toEqual([pairId]);
  });

  it("ignores a file that is not a postcard", () => {
    const result = partitionPostcardSelection({
      selectedIds: ["photo"],
      assets: [{ id: "photo", originalFileName: "holiday.jpg" }],
      attempts: [],
      transcribedPairIds: new Set(),
    });
    expect(result.skippedNotPostcard).toBe(1);
    expect(result.eligible).toEqual([]);
  });

  it("includes a failed attempt as the next attempt number", () => {
    const result = partitionPostcardSelection({
      selectedIds: [writing.id],
      assets: [writing],
      attempts: [{ pairId, attempt: 1, status: "failed" }],
      transcribedPairIds: new Set(),
    });
    expect(result.eligible).toEqual([
      {
        pairId,
        assetId: writing.id,
        attempt: 2,
        requestId: `${pairId}-r-pass1-a2`,
      },
    ]);
  });

  it("includes a completed attempt that produced no transcript", () => {
    const result = partitionPostcardSelection({
      selectedIds: [writing.id],
      assets: [writing],
      attempts: [{ pairId, attempt: 1, status: "completed" }],
      transcribedPairIds: new Set(),
    });
    expect(result.eligible[0]?.attempt).toBe(2);
  });
});
