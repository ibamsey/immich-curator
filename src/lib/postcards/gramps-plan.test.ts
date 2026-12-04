import { describe, expect, it } from "vitest";
import { planGrampsWrite } from "./gramps-plan";

describe("planGrampsWrite", () => {
  it("creates the records when the pair id has no source", () => {
    expect(planGrampsWrite(null)).toEqual({ action: "create" });
  });

  it("updates the existing note instead of creating a second source", () => {
    expect(
      planGrampsWrite({ handle: "source-1", noteHandles: ["note-1"] }),
    ).toEqual({
      action: "update-note",
      sourceHandle: "source-1",
      noteHandle: "note-1",
    });
  });

  it("attaches a note when the source has none", () => {
    expect(planGrampsWrite({ handle: "source-1", noteHandles: [] })).toEqual({
      action: "attach-note",
      sourceHandle: "source-1",
    });
  });
});
