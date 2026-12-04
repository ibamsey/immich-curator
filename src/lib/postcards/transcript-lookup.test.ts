import { describe, expect, it } from "vitest";
import type { AttemptDetail } from "@/lib/postcards/store";
import type { TranscriptSections } from "@/lib/postcards/sections";
import {
  lookupPostcardTranscripts,
  PostcardTranscriptInputError,
  type TranscriptLookupDeps,
} from "@/lib/postcards/transcript-lookup";

const PAIR = "2026-12-02_21-45-50";
const PICTURE = "17807316-c544-4938-8d9c-9554ca4339ec";
const WRITING = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

const stored: TranscriptSections = {
  message: "Dear Lil",
  attribution: "Fred\nMum",
  address: "Not present",
  other: "Not present",
  postmark: "Not present",
  location: "Not present",
  stamp: "Not present",
  postingDate: "unknown",
  dateBasis: "Not present",
  reviewNotes: "Not present",
};

function attempt(
  pairId: string,
  attemptNo: number,
  sections: TranscriptSections | null,
): AttemptDetail {
  return {
    pairId,
    assetId: WRITING,
    attempt: attemptNo,
    requestId: `${pairId}-a${attemptNo}`,
    status: "completed",
    batchId: null,
    grampsWrittenAt: null,
    sections,
  };
}

function deps(partial: Partial<TranscriptLookupDeps> = {}): TranscriptLookupDeps {
  return {
    loadAsset: async () => ({ originalFileName: `card_${PAIR}_f.jpg` }),
    loadTranscripts: async () => ({}),
    loadAttempts: async () => [],
    ...partial,
  };
}

describe("lookupPostcardTranscripts", () => {
  it("returns the stored fields and marks a readable message as transcribed", async () => {
    const result = await lookupPostcardTranscripts([PAIR], deps({
      loadTranscripts: async () => ({ [PAIR]: stored }),
    }));
    expect(result.cards).toEqual([
      {
        id: PAIR,
        pairId: PAIR,
        transcribed: true,
        sections: stored,
        error: null,
      },
    ]);
  });

  it("reports a card with no note as not transcribed", async () => {
    const result = await lookupPostcardTranscripts([PAIR], deps());
    expect(result.cards[0]).toMatchObject({
      pairId: PAIR,
      transcribed: false,
      sections: null,
      error: null,
    });
  });

  it("keeps attribution-only text without counting it as a transcription", async () => {
    const sections = { ...stored, message: "Not present", attribution: "Fred" };
    const result = await lookupPostcardTranscripts([PAIR], deps({
      loadTranscripts: async () => ({ [PAIR]: sections }),
    }));
    expect(result.cards[0]?.transcribed).toBe(false);
    expect(result.cards[0]?.sections?.attribution).toBe("Fred");
  });

  it("resolves either side of a pair to the same transcript", async () => {
    const result = await lookupPostcardTranscripts([PICTURE, WRITING], deps({
      loadAsset: async (id) => ({
        originalFileName:
          id === WRITING ? `card_${PAIR}_r.jpg` : `card_${PAIR}_f.jpg`,
      }),
      loadTranscripts: async () => ({ [PAIR]: stored }),
    }));
    expect(result.cards.map((card) => card.pairId)).toEqual([PAIR, PAIR]);
    expect(result.cards.every((card) => card.transcribed)).toBe(true);
  });

  it("uses the latest attempt when Gramps has no note", async () => {
    const older = { ...stored, message: "old" };
    const newer = { ...stored, message: "new" };
    const result = await lookupPostcardTranscripts([PAIR], deps({
      loadAttempts: async () => [attempt(PAIR, 1, older), attempt(PAIR, 2, newer)],
    }));
    expect(result.cards[0]?.sections?.message).toBe("new");
    expect(result.cards[0]?.transcribed).toBe(true);
  });

  it("prefers the Gramps note over an attempt", async () => {
    const result = await lookupPostcardTranscripts([PAIR], deps({
      loadTranscripts: async () => ({ [PAIR]: stored }),
      loadAttempts: async () => [attempt(PAIR, 1, { ...stored, message: "attempt" })],
    }));
    expect(result.cards[0]?.sections?.message).toBe("Dear Lil");
  });

  it("rejects an id that is neither an asset nor a pair", async () => {
    const result = await lookupPostcardTranscripts(["photo_1.jpg"], deps());
    expect(result.cards[0]).toMatchObject({
      pairId: null,
      transcribed: false,
      sections: null,
    });
    expect(result.cards[0]?.error).toMatch(/Unrecognised id/);
  });

  it("rejects a photograph that is not a postcard scan", async () => {
    const result = await lookupPostcardTranscripts([PICTURE], deps({
      loadAsset: async () => ({ originalFileName: "holiday.jpg" }),
    }));
    expect(result.cards[0]?.error).toBe("Not a postcard scan.");
  });

  it("rejects a missing asset", async () => {
    const result = await lookupPostcardTranscripts([PICTURE], deps({
      loadAsset: async () => null,
    }));
    expect(result.cards[0]?.error).toBe("Asset not found.");
  });

  it("rejects an empty list", async () => {
    await expect(lookupPostcardTranscripts([], deps())).rejects.toBeInstanceOf(
      PostcardTranscriptInputError,
    );
  });
});
