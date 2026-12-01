import { describe, expect, it } from "vitest";
import type { ScopeBrief } from "@/lib/deduction/types";
import {
  briefToForm,
  formToBrief,
  investigationDateLabel,
  notesPreview,
} from "@/lib/deduction/investigation-form";

const sample: ScopeBrief = {
  title: "South Devon families, 1900–1950",
  families: [
    { surname: "Bamsey", anchors: ["I0101", "I0045"] },
    { surname: "Brain" },
  ],
  places: [
    {
      name: "South Devon",
      includes: ["Devon", "Torquay"],
    },
  ],
  dates: { from: 1900, to: 1950 },
  collections: { tagValues: ["archive/bag/orange/pouch6"] },
  notes: "Fred and Lilian lived at Poundsgate from the 1930s.",
  policy: {
    livingPeople: "name in Immich; do not create or edit tree records",
    externalImageUpload: false,
  },
};

describe("investigation form mapping", () => {
  it("round-trips the main brief fields", () => {
    const back = formToBrief(briefToForm(sample));
    expect(back.title).toBe(sample.title);
    expect(back.families).toEqual([
      { surname: "Bamsey", anchors: ["I0101", "I0045"] },
      { surname: "Brain" },
    ]);
    expect(back.places).toEqual(sample.places);
    expect(back.dates).toEqual({ from: 1900, to: 1950 });
    expect(back.collections).toEqual({
      tagValues: ["archive/bag/orange/pouch6"],
    });
    expect(back.notes).toBe(sample.notes);
    expect(back.policy?.livingPeople).toBe(sample.policy?.livingPeople);
    expect(back.policy?.externalImageUpload).toBeUndefined();
  });

  it("omits empty optional sections", () => {
    const brief = formToBrief({
      ...briefToForm({ title: "Whole library" }),
      title: "Whole library",
    });
    expect(brief).toEqual({ title: "Whole library" });
  });

  it("formats a date window and notes excerpt", () => {
    expect(investigationDateLabel(sample)).toBe("1900–1950");
    expect(notesPreview("short")).toBe("short");
    expect(notesPreview("a".repeat(200))?.endsWith("…")).toBe(true);
  });
});
