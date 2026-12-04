import { describe, expect, it, vi } from "vitest";
import type { TranscriptSections } from "@/lib/postcards/sections";
import { PostcardTranscriptInputError } from "@/lib/postcards/transcript-lookup";
import {
  applyPostcardTranscriptUpdate,
  type TranscriptUpdateDeps,
} from "@/lib/postcards/transcript-update";

const PAIR = "2026-12-02_21-45-50";
const PICTURE = "17807316-c544-4938-8d9c-9554ca4339ec";

const stored: TranscriptSections = {
  message: "Dear Lil",
  attribution: "Not present",
  address: "Post Office",
  other: "Not present",
  postmark: "Not present",
  location: "Not present",
  stamp: "Not present",
  postingDate: "unknown",
  dateBasis: "Not present",
  reviewNotes: "The place name is uncertain.",
};

function deps(partial: Partial<TranscriptUpdateDeps> = {}): TranscriptUpdateDeps {
  return {
    loadAsset: async () => ({ originalFileName: `card_${PAIR}_f.jpg` }),
    loadTranscripts: async () => ({ [PAIR]: stored }),
    save: async (_pairId, sections) => sections,
    ...partial,
  };
}

describe("applyPostcardTranscriptUpdate", () => {
  it("replaces the named section and leaves the others", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardTranscriptUpdate(
      { id: PAIR, attribution: "Fred\nMum" },
      deps({ save }),
    );
    expect(save).toHaveBeenCalledWith(PAIR, {
      ...stored,
      attribution: "Fred\nMum",
    });
    expect(result).toMatchObject({
      id: PAIR,
      pairId: PAIR,
      transcribed: true,
      error: null,
    });
    expect(result.sections?.attribution).toBe("Fred\nMum");
    expect(result.sections?.message).toBe("Dear Lil");
    expect(result.sections?.reviewNotes).toBe("The place name is uncertain.");
  });

  it("stores a blank section as Not present", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardTranscriptUpdate(
      { id: PAIR, message: "   " },
      deps({ save }),
    );
    expect(save.mock.calls[0]?.[1].message).toBe("Not present");
    expect(result.transcribed).toBe(true);
    expect(result.sections?.address).toBe("Post Office");
  });

  it("resolves a picture asset to the pair before saving", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardTranscriptUpdate(
      { id: PICTURE, reviewNotes: "Checked the sign-off." },
      deps({ save }),
    );
    expect(save.mock.calls[0]?.[0]).toBe(PAIR);
    expect(result.pairId).toBe(PAIR);
    expect(result.sections?.reviewNotes).toBe("Checked the sign-off.");
  });

  it("does not save when no transcript is stored", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardTranscriptUpdate(
      { id: PAIR, attribution: "Fred" },
      deps({ loadTranscripts: async () => ({}), save }),
    );
    expect(save).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      pairId: PAIR,
      transcribed: false,
      sections: null,
      error: `No transcript is stored for ${PAIR}.`,
    });
  });

  it("does not save an id that is not a postcard", async () => {
    const save = vi.fn(async (_pairId: string, sections: TranscriptSections) => sections);
    const result = await applyPostcardTranscriptUpdate(
      { id: PICTURE, attribution: "Fred" },
      deps({
        loadAsset: async () => ({ originalFileName: "holiday.jpg" }),
        save,
      }),
    );
    expect(save).not.toHaveBeenCalled();
    expect(result.error).toBe("Not a postcard scan.");
  });

  it("requires a section to change", async () => {
    await expect(
      applyPostcardTranscriptUpdate({ id: PAIR }, deps()),
    ).rejects.toBeInstanceOf(PostcardTranscriptInputError);
  });
});
