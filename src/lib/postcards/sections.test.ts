import { describe, expect, it } from "vitest";
import {
  completePostingDate,
  countsAsTranscription,
  formatTranscriptNote,
  handwrittenDateLines,
  parseSections,
  rewriteTranscriptNote,
  transcriptMessageText,
} from "./sections";

const reply = `Message
Dear Lil,
Just a line.

Address
14 Station Road
Paignton

Other handwriting
Not present

Postmark
TORQUAY 12 MAY

Stamp
Unreadable

Posting date
12 May, year unknown

Date basis
Dispatch postmark, year not readable

Review notes
Not present`;

const empty = {
  message: "Not present",
  attribution: "Not present",
  address: "Not present",
  other: "Not present",
  postmark: "Not present",
  location: "Not present",
  stamp: "Not present",
  postingDate: "unknown",
  dateBasis: "Not present",
  reviewNotes: "Not present",
};

describe("parseSections", () => {
  it("reads the sections and keeps line breaks", () => {
    expect(parseSections(reply)?.message).toBe("Dear Lil,\nJust a line.");
    expect(parseSections(reply)?.address).toBe("14 Station Road\nPaignton");
    expect(parseSections(reply)?.postmark).toBe("TORQUAY 12 MAY");
    expect(parseSections(reply)?.postingDate).toBe("12 May, year unknown");
  });

  it("accepts a heading with a trailing description", () => {
    const parsed = parseSections(
      "Message — greeting\nHello\n\nPostmark — visible text\nPAIGNTON\n\nReview notes:\nNone",
    );
    expect(parsed?.message).toBe("Hello");
    expect(parsed?.postmark).toBe("PAIGNTON");
    expect(parsed?.reviewNotes).toBe("None");
    expect(parsed?.stamp).toBe("Not present");
  });

  it("treats a Notes heading from the first prompt as review notes", () => {
    expect(parseSections("Message\nHello\n\nNotes\nTurned 90 degrees")?.reviewNotes).toBe(
      "Turned 90 degrees",
    );
  });

  it("returns null when the reply has no section headings", () => {
    expect(parseSections("Dear Lil, just a line.")).toBeNull();
  });

  it("leaves attribution empty when an older reply has no heading", () => {
    expect(parseSections(reply)?.attribution).toBe("Not present");
  });

  it("leaves location empty when an older reply has no heading", () => {
    expect(parseSections(reply)?.location).toBe("Not present");
  });

  it("keeps the place the card was sent from, including a tentative reading", () => {
    const parsed = parseSections(`${reply}\n\nLocation\n[Torquay?]\n`);
    expect(parsed?.location).toBe("[Torquay?]");
  });

  it("drops a markdown fence around a section and keeps the text", () => {
    const parsed = parseSections(
      "Message\nDear Lil\n\nOther handwriting\n```text\nCharleville, Queensland,\nAustralia.\n```\n",
    );
    expect(parsed?.other).toBe("Charleville, Queensland,\nAustralia.");
    expect(parsed?.message).toBe("Dear Lil");
  });

  it("keeps a sign-off list, including a truncated name", () => {
    const parsed = parseSections(
      `${reply}\n\nAttribution\nFred\n[Mum?]\nJ.\n`,
    );
    expect(parsed?.attribution).toBe("Fred\n[Mum?]\nJ.");
  });
});

describe("transcriptMessageText", () => {
  it("returns the message and ignores a section that is not a message", () => {
    expect(transcriptMessageText({ ...empty, message: "Dear Lil" })).toBe("Dear Lil");
    expect(transcriptMessageText({ ...empty, address: "Paignton" })).toBeNull();
    expect(transcriptMessageText({ ...empty, message: "[illegible]" })).toBeNull();
  });
});

describe("countsAsTranscription", () => {
  it("ignores date commentary and absent or unreadable sections", () => {
    expect(countsAsTranscription(empty)).toBe(false);
    expect(
      countsAsTranscription({ ...empty, reviewNotes: "The order is unclear" }),
    ).toBe(false);
    expect(countsAsTranscription({ ...empty, message: "[illegible]" })).toBe(false);
    expect(countsAsTranscription({ ...empty, postmark: "Unreadable" })).toBe(false);
  });

  it("counts handwriting, a postmark, or a stamp", () => {
    expect(countsAsTranscription({ ...empty, message: "[illegible] Lil" })).toBe(true);
    expect(countsAsTranscription({ ...empty, postmark: "TORQUAY" })).toBe(true);
    expect(countsAsTranscription({ ...empty, stamp: "1d red" })).toBe(true);
  });

  it("does not count an attribution list on its own", () => {
    expect(countsAsTranscription({ ...empty, attribution: "Fred\nMum" })).toBe(false);
  });

  it("does not count a sending place on its own", () => {
    expect(countsAsTranscription({ ...empty, location: "Torquay" })).toBe(false);
  });
});

describe("formatTranscriptNote", () => {
  it("puts the status line above the sections", () => {
    const sections = parseSections(reply);
    expect(sections).not.toBeNull();
    const note = formatTranscriptNote(sections!, "2026-12-02");
    expect(note.startsWith("Transcript: draft (external, 2026-12-02)\n\nMessage\n")).toBe(
      true,
    );
    expect(note).toContain("Posting date\n12 May, year unknown");
    expect(note).toContain("Review notes\nNot present");
  });
});

describe("rewriteTranscriptNote", () => {
  it("keeps the status line and replaces the edited section", () => {
    const sections = parseSections(reply);
    expect(sections).not.toBeNull();
    const existing = formatTranscriptNote(sections!, "2026-12-02");
    const note = rewriteTranscriptNote(
      existing,
      { ...sections!, message: "  Dear Lil,\nHome safe.  ", address: "   " },
      "2026-12-04",
    );
    expect(note.startsWith("Transcript: draft (external, 2026-12-02)\n\n")).toBe(true);
    expect(note).toContain("Message\nDear Lil,\nHome safe.");
    expect(note).toContain("Address\nNot present");
    expect(note).not.toContain("Just a line.");
    expect(parseSections(note)?.message).toBe("Dear Lil,\nHome safe.");
  });
});

describe("completePostingDate", () => {
  it("accepts only a full YYYY-MM-DD date", () => {
    expect(completePostingDate("1931-05-12")).toEqual({
      day: 12,
      month: 5,
      year: 1931,
    });
    expect(completePostingDate("12 May, year unknown")).toBeNull();
    expect(completePostingDate("unknown")).toBeNull();
  });
});

describe("handwrittenDateLines", () => {
  it("reports handwritten dates and the posting date", () => {
    const sections = parseSections(reply);
    expect(sections).not.toBeNull();
    expect(handwrittenDateLines(sections!)).toEqual([
      "TORQUAY 12 MAY",
      "12 May, year unknown",
    ]);
  });
});
