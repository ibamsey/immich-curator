export type TranscriptSections = {
  message: string;
  attribution: string;
  address: string;
  other: string;
  postmark: string;
  location: string;
  stamp: string;
  postingDate: string;
  dateBasis: string;
  reviewNotes: string;
};

const HEADINGS: { key: keyof TranscriptSections; label: string }[] = [
  { key: "message", label: "message" },
  { key: "attribution", label: "attribution" },
  { key: "address", label: "address" },
  { key: "other", label: "other handwriting" },
  { key: "postmark", label: "postmark" },
  { key: "location", label: "location" },
  { key: "stamp", label: "stamp" },
  { key: "postingDate", label: "posting date" },
  { key: "dateBasis", label: "date basis" },
  { key: "reviewNotes", label: "review notes" },
  { key: "reviewNotes", label: "notes" },
];

export const TRANSCRIPT_FIELD_LABELS: { key: keyof TranscriptSections; label: string }[] = [
  { key: "message", label: "Message" },
  { key: "attribution", label: "Attribution" },
  { key: "address", label: "Address" },
  { key: "other", label: "Other handwriting" },
  { key: "postmark", label: "Postmark" },
  { key: "location", label: "Location" },
  { key: "stamp", label: "Stamp" },
  { key: "postingDate", label: "Posting date" },
  { key: "dateBasis", label: "Date basis" },
  { key: "reviewNotes", label: "Review notes" },
];

function headingKey(line: string): keyof TranscriptSections | null {
  const stripped = line
    .trim()
    .replace(/^[#*\-\s]+/, "")
    .replace(/[*#]+$/, "")
    .replace(/[:—–-]\s+.*$/, "")
    .replace(/:$/, "")
    .trim()
    .toLowerCase();
  return HEADINGS.find((heading) => heading.label === stripped)?.key ?? null;
}

/** A markdown fence the model wrapped around a section, such as ```text. */
function isFenceLine(line: string): boolean {
  return /^\s*```[\w-]*\s*$/.test(line);
}

/** Split a model reply into the prompt sections. Null when no heading is present. */
export function parseSections(text: string): TranscriptSections | null {
  const sections = {} as TranscriptSections;
  let current: keyof TranscriptSections | null = null;
  let found = false;
  const buffers = Object.fromEntries(
    TRANSCRIPT_FIELD_LABELS.map((heading) => [heading.key, [] as string[]]),
  ) as Record<keyof TranscriptSections, string[]>;
  for (const line of text.split(/\r?\n/)) {
    const key = headingKey(line);
    if (key) {
      current = key;
      found = true;
      continue;
    }
    if (current && !isFenceLine(line)) buffers[current].push(line);
  }
  if (!found) return null;
  for (const heading of TRANSCRIPT_FIELD_LABELS) {
    const value = buffers[heading.key].join("\n").trim();
    sections[heading.key] = value || "Not present";
  }
  return sections;
}

export function sectionHasText(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /^(not present|unreadable|unknown)\.?$/i.test(trimmed)) return false;
  const stripped = trimmed
    .replace(/\[illegible\]/gi, "")
    .replace(/\[cut off\]/gi, "")
    .trim();
  return stripped.length > 0;
}

/** The message section when it has readable text. Date commentary is not a message. */
export function transcriptMessageText(sections: TranscriptSections): string | null {
  return sectionHasText(sections.message) ? sections.message.trim() : null;
}

/** True when the card itself has readable text. Date commentary never counts on its own. */
export function countsAsTranscription(sections: TranscriptSections): boolean {
  return (
    sectionHasText(sections.message) ||
    sectionHasText(sections.address) ||
    sectionHasText(sections.other) ||
    sectionHasText(sections.postmark) ||
    sectionHasText(sections.stamp)
  );
}

export function formatTranscriptNote(
  sections: TranscriptSections,
  isoDate: string,
): string {
  const lines = [`Transcript: draft (external, ${isoDate})`, ""];
  for (const heading of TRANSCRIPT_FIELD_LABELS) {
    lines.push(heading.label, sections[heading.key], "");
  }
  return lines.join("\n").trimEnd();
}

/** Blank sections are stored as `Not present`, matching a parsed note. */
export function canonicalSections(sections: TranscriptSections): TranscriptSections {
  const next = { ...sections };
  for (const heading of TRANSCRIPT_FIELD_LABELS) {
    next[heading.key] = sections[heading.key].trim() || "Not present";
  }
  return next;
}

/**
 * Replace section bodies in an existing note. The status line stays so a
 * curator edit is not recorded as a new external reading.
 */
export function rewriteTranscriptNote(
  existing: string,
  sections: TranscriptSections,
  isoDate: string,
): string {
  const stored = canonicalSections(sections);
  const first = existing.split(/\r?\n/, 1)[0]?.trim() ?? "";
  const status = first.toLowerCase().startsWith("transcript:")
    ? first
    : `Transcript: draft (curator, ${isoDate})`;
  const lines = [status, ""];
  for (const heading of TRANSCRIPT_FIELD_LABELS) {
    lines.push(heading.label, stored[heading.key], "");
  }
  return lines.join("\n").trimEnd();
}

const COMPLETE_POSTING_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A posting date the prompt wrote as YYYY-MM-DD. Partial dates stay in the note. */
export function completePostingDate(
  postingDate: string,
): { day: number; month: number; year: number } | null {
  const match = COMPLETE_POSTING_DATE.exec(postingDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
}

const DATE_PATTERN =
  /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+\d{2,4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{2,4})?)\b/i;

/** Lines that carry a date. The command prints these. Only a complete posting date is stored on the media. */
export function handwrittenDateLines(sections: TranscriptSections): string[] {
  const lines = [
    sections.message,
    sections.address,
    sections.other,
    sections.postmark,
    sections.postingDate,
  ]
    .join("\n")
    .split(/\r?\n/);
  return lines.map((line) => line.trim()).filter((line) => DATE_PATTERN.test(line));
}
