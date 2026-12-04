import { describe, expect, it, vi } from "vitest";
import type { TranscriptSections } from "@/lib/postcards/sections";
import {
  applyPostcardLocationUpdate,
  lookupPostcardLocations,
} from "@/lib/postcards/location";
import type { TranscriptLookupDeps } from "@/lib/postcards/transcript-lookup";
import type { TranscriptUpdateDeps } from "@/lib/postcards/transcript-update";

const PAIR = "2026-12-02_21-45-50";
const PICTURE = "17807316-c544-4938-8d9c-9554ca4339ec";

const stored: TranscriptSections = {
  message: "Dear Lil",
  attribution: "Fred",
  address: "Post Office, Poundsgate",
  other: "Not present",
  postmark: "TORQUAY 12 MAY",
  location: "Not present",
  stamp: "Not present",
  postingDate: "unknown",
  dateBasis: "Not present",
  reviewNotes: "Not present",
};

function readDeps(partial: Partial<TranscriptLookupDeps> = {}): TranscriptLookupDeps {
  return {
    loadAsset: async () => ({ originalFileName: `card_${PAIR}_f.jpg` }),
    loadTranscripts: async () => ({ [PAIR]: stored }),
    loadAttempts: async () => [],
    ...partial,
  };
}

function writeDeps(partial: Partial<TranscriptUpdateDeps> = {}): TranscriptUpdateDeps {
  return {
    loadAsset: async () => ({ originalFileName: `card_${PAIR}_f.jpg` }),
    loadTranscripts: async () => ({ [PAIR]: stored }),
    save: async (_pairId, sections) => sections,
    ...partial,
  };
}

describe("lookupPostcardLocations", () => {
  it("returns the sent-from place and leaves the address out", async () => {
    const result = await lookupPostcardLocations([PAIR], readDeps({
      loadTranscripts: async () => ({ [PAIR]: { ...stored, location: "[Torquay?]" } }),
    }));
    expect(result.cards[0]).toEqual({
      id: PAIR,
      pairId: PAIR,
      location: "[Torquay?]",
      known: true,
      error: null,
    });
  });

  it("reports an empty location as unknown", async () => {
    const result = await lookupPostcardLocations([PAIR], readDeps());
    expect(result.cards[0]).toMatchObject({
      location: "Not present",
      known: false,
      error: null,
    });
  });

  it("returns no location when the card has no transcript", async () => {
    const result = await lookupPostcardLocations([PAIR], readDeps({
      loadTranscripts: async () => ({}),
    }));
    expect(result.cards[0]).toMatchObject({
      location: null,
      known: false,
      error: null,
    });
  });
});

describe("applyPostcardLocationUpdate", () => {
  it("replaces the sent-from place and leaves the address", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardLocationUpdate(
      { id: PICTURE, location: "Torquay" },
      writeDeps({ save }),
    );
    expect(save).toHaveBeenCalledWith(PAIR, { ...stored, location: "Torquay" });
    expect(result).toEqual({
      id: PICTURE,
      pairId: PAIR,
      location: "Torquay",
      known: true,
      error: null,
    });
    expect(save.mock.calls[0]?.[1].address).toBe("Post Office, Poundsgate");
  });

  it("stores a blank place as Not present", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardLocationUpdate(
      { id: PAIR, location: "  " },
      writeDeps({ save }),
    );
    expect(result).toMatchObject({ location: "Not present", known: false, error: null });
  });

  it("does not save when no transcript is stored", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardLocationUpdate(
      { id: PAIR, location: "Torquay" },
      writeDeps({ loadTranscripts: async () => ({}), save }),
    );
    expect(save).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      location: null,
      known: false,
      error: `No transcript is stored for ${PAIR}.`,
    });
  });
});
