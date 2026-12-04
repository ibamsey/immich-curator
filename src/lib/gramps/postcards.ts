import { grampsMediaPath } from "@/lib/gramps/service";
import { getAsset, getCurrentUser } from "@/lib/immich/assets";
import {
  createObject,
  findMediaByPath,
  getMediaObject,
  getNote,
  getSource,
  listGrampsRecords,
  putMediaObject,
  putNote,
  putSource,
  type GrampsRecord,
} from "@/lib/gramps/client";
import { planGrampsWrite, type StoredSource } from "@/lib/postcards/gramps-plan";
import {
  canonicalSections,
  completePostingDate,
  formatTranscriptNote,
  parseSections,
  rewriteTranscriptNote,
  type TranscriptSections,
} from "@/lib/postcards/sections";

const POSTCARD_TAG = "Postcard";
const MESSAGE_TAG = "Postcard message";

function handles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function noteBody(text: string): GrampsRecord {
  return {
    _class: "Note",
    text: { _class: "StyledText", string: text, tags: [] },
    format: 1,
    type: { _class: "NoteType", value: 3, string: "" },
    private: false,
  };
}

async function ensureTag(name: string, cache: Map<string, string>): Promise<string> {
  const existing = cache.get(name);
  if (existing) return existing;
  const created = await createObject({
    _class: "Tag",
    name,
    color: "#5C4033",
    priority: 0,
  });
  if (!created.handle) throw new Error(`Gramps did not return a handle for tag ${name}`);
  cache.set(name, created.handle);
  return created.handle;
}

async function tagCache(): Promise<Map<string, string>> {
  const tags = await listGrampsRecords("/api/tags/");
  const cache = new Map<string, string>();
  for (const tag of tags) {
    if (typeof tag.name === "string" && tag.handle) cache.set(tag.name, tag.handle);
  }
  return cache;
}

async function sourceForPair(pairId: string): Promise<StoredSource | null> {
  const sources = await listGrampsRecords("/api/sources/");
  const listed = sources.find((source) => source.abbrev === pairId);
  if (!listed?.handle) return null;
  const source = await getSource(listed.handle);
  return { handle: listed.handle, noteHandles: handles(source.note_list) };
}

async function writeNoteText(handle: string, text: string): Promise<void> {
  const note = await getNote(handle);
  const current =
    note.text && typeof note.text === "object"
      ? (note.text as GrampsRecord)
      : { _class: "StyledText", tags: [] };
  note.text = { ...current, _class: "StyledText", string: text };
  note.format = 1;
  await putNote(handle, note);
}

async function createTranscript(text: string): Promise<string> {
  const created = await createObject(noteBody(text));
  if (!created.handle) throw new Error("Gramps did not return a note handle");
  return created.handle;
}

function grampsDate(postingDate: string): GrampsRecord | null {
  const date = completePostingDate(postingDate);
  if (!date) return null;
  return {
    _class: "Date",
    calendar: 0,
    modifier: 0,
    quality: 0,
    dateval: [date.day, date.month, date.year, false],
    text: "",
    sortval: date.year * 10000 + date.month * 100 + date.day,
    newyear: 0,
  };
}

function firstMediaHandle(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  for (const item of value) {
    if (typeof item === "string" && item) return item;
    if (item && typeof item === "object" && "ref" in item) {
      const ref = (item as { ref?: unknown }).ref;
      if (typeof ref === "string" && ref) return ref;
    }
  }
  return null;
}

function emptyGrampsDate(): GrampsRecord {
  return {
    _class: "Date",
    calendar: 0,
    modifier: 0,
    quality: 0,
    dateval: [0, 0, 0, false],
    text: "",
    sortval: 0,
    newyear: 0,
  };
}

async function writeMediaDate(
  mediaHandle: string,
  postingDate: string,
  clearWhenIncomplete = false,
): Promise<void> {
  const date = grampsDate(postingDate);
  if (!date && !clearWhenIncomplete) return;
  const media = await getMediaObject(mediaHandle);
  media.date = date ?? emptyGrampsDate();
  await putMediaObject(mediaHandle, media);
}

export class MissingTranscriptError extends Error {
  constructor(pairId: string) {
    super(`No transcript is stored for ${pairId}`);
    this.name = "MissingTranscriptError";
  }
}

function noteString(note: GrampsRecord): string {
  const text = note.text;
  if (!text || typeof text !== "object") return "";
  const value = (text as { string?: unknown }).string;
  return typeof value === "string" ? value : "";
}

/** Replace the stored transcript for a pair. Does not create a new note. */
export async function updatePostcardTranscript(input: {
  pairId: string;
  sections: TranscriptSections;
  isoDate: string;
}): Promise<TranscriptSections> {
  const source = await sourceForPair(input.pairId);
  const plan = planGrampsWrite(source);
  if (plan.action !== "update-note") {
    throw new MissingTranscriptError(input.pairId);
  }
  const stored = canonicalSections(input.sections);
  const existing = noteString(await getNote(plan.noteHandle));
  const previous = parseSections(existing);
  await writeNoteText(
    plan.noteHandle,
    rewriteTranscriptNote(existing, stored, input.isoDate),
  );
  if (previous?.postingDate !== stored.postingDate) {
    const full = await getSource(plan.sourceHandle);
    const mediaHandle = firstMediaHandle(full.media_list);
    if (mediaHandle) await writeMediaDate(mediaHandle, stored.postingDate, true);
  }
  return stored;
}

async function ensureMedia(
  assetId: string,
  noteHandle: string,
  messageTag: string,
): Promise<string> {
  const [asset, user] = await Promise.all([getAsset(assetId), getCurrentUser()]);
  if (!asset.originalPath) throw new Error(`Asset ${assetId} has no original path`);
  const path = grampsMediaPath(user.id, asset.originalPath);
  const existing = await findMediaByPath(path);
  if (existing?.handle) return existing.handle;
  const created = await createObject({
    _class: "Media",
    path,
    mime: asset.originalMimeType ?? "image/jpeg",
    desc: "Message",
    note_list: [noteHandle],
    tag_list: [messageTag],
    attribute_list: [],
    citation_list: [],
    private: false,
  });
  if (!created.handle) throw new Error("Gramps did not return a media handle");
  return created.handle;
}

export async function storePostcardTranscript(input: {
  pairId: string;
  assetId: string;
  sections: TranscriptSections;
  isoDate: string;
}): Promise<"created" | "updated"> {
  const text = formatTranscriptNote(input.sections, input.isoDate);
  const tags = await tagCache();
  const postcardTag = await ensureTag(POSTCARD_TAG, tags);
  const messageTag = await ensureTag(MESSAGE_TAG, tags);
  const source = await sourceForPair(input.pairId);
  const plan = planGrampsWrite(source);

  if (plan.action === "update-note") {
    await writeNoteText(plan.noteHandle, text);
    const full = await getSource(plan.sourceHandle);
    const mediaHandle = firstMediaHandle(full.media_list);
    if (mediaHandle) await writeMediaDate(mediaHandle, input.sections.postingDate);
    return "updated";
  }

  const noteHandle = await createTranscript(text);
  if (plan.action === "attach-note") {
    const full = await getSource(plan.sourceHandle);
    full.note_list = [...handles(full.note_list), noteHandle];
    await putSource(plan.sourceHandle, full);
    return "updated";
  }

  const mediaHandle = await ensureMedia(input.assetId, noteHandle, messageTag);
  await writeMediaDate(mediaHandle, input.sections.postingDate);
  const media = await getMediaObject(mediaHandle);
  const noteList = handles(media.note_list);
  if (!noteList.includes(noteHandle)) {
    media.note_list = [...noteList, noteHandle];
    media.desc = "Message";
    await putMediaObject(mediaHandle, media);
  }
  await createObject({
    _class: "Source",
    title: "Postcard",
    abbrev: input.pairId,
    author: "",
    pubinfo: "",
    note_list: [noteHandle],
    media_list: [
      {
        _class: "MediaRef",
        ref: mediaHandle,
        private: false,
        citation_list: [],
        note_list: [],
        attribute_list: [],
      },
    ],
    attribute_list: [],
    reporef_list: [],
    tag_list: [postcardTag],
    private: false,
  });
  return "created";
}
