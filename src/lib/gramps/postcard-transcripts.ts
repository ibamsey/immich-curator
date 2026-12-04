import {
  getNote,
  getSource,
  listGrampsRecords,
  type GrampsRecord,
} from "@/lib/gramps/client";
import {
  parseSections,
  type TranscriptSections,
} from "@/lib/postcards/sections";

const PAIR_ID = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/;

function handles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function noteString(note: GrampsRecord): string {
  const text = note.text;
  if (!text || typeof text !== "object") return "";
  const value = (text as { string?: unknown }).string;
  return typeof value === "string" ? value : "";
}

/** Transcript sections stored on the Gramps source whose abbreviation is the pair id. */
export async function loadPostcardTranscripts(
  pairIds: readonly string[],
): Promise<Record<string, TranscriptSections>> {
  const wanted = new Set(pairIds.filter((id) => PAIR_ID.test(id)));
  if (wanted.size === 0) return {};
  const sources = await listGrampsRecords("/api/sources/");
  const matches = sources.filter(
    (source) => typeof source.abbrev === "string" && wanted.has(source.abbrev),
  );
  const transcripts: Record<string, TranscriptSections> = {};
  await Promise.all(
    matches.map(async (source) => {
      const pairId = source.abbrev as string;
      let noteHandles = handles(source.note_list);
      if (noteHandles.length === 0 && source.handle) {
        const full = await getSource(source.handle);
        noteHandles = handles(full.note_list);
      }
      const handle = noteHandles[0];
      if (!handle) return;
      const sections = parseSections(noteString(await getNote(handle)));
      if (sections) transcripts[pairId] = sections;
    }),
  );
  return transcripts;
}
