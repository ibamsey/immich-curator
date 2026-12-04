export type StoredSource = {
  handle: string;
  noteHandles: string[];
};

export type GrampsWritePlan =
  | { action: "create" }
  | { action: "update-note"; sourceHandle: string; noteHandle: string }
  | { action: "attach-note"; sourceHandle: string };

/** A source with this pair id is updated. Anything else is created once. */
export function planGrampsWrite(source: StoredSource | null): GrampsWritePlan {
  if (!source) return { action: "create" };
  const noteHandle = source.noteHandles.find((handle) => handle.length > 0);
  if (noteHandle) {
    return { action: "update-note", sourceHandle: source.handle, noteHandle };
  }
  return { action: "attach-note", sourceHandle: source.handle };
}
