"use client";

import { useEffect, useRef, useState } from "react";
import {
  canonicalSections,
  TRANSCRIPT_FIELD_LABELS,
  type TranscriptSections,
} from "@/lib/postcards/sections";
import { cn } from "@/lib/utils";

function sameSections(a: TranscriptSections, b: TranscriptSections): boolean {
  return TRANSCRIPT_FIELD_LABELS.every((field) => a[field.key] === b[field.key]);
}

export function PostcardTranscriptFields({
  pairId,
  sections,
  onSaved,
}: {
  pairId: string;
  sections: TranscriptSections;
  onSaved?: (sections: TranscriptSections) => void;
}) {
  const [draft, setDraft] = useState(sections);
  const [editing, setEditing] = useState<keyof TranscriptSections | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draftRef = useRef(sections);
  const savedRef = useRef(sections);
  const queueRef = useRef(Promise.resolve());
  const pendingKeyRef = useRef<keyof TranscriptSections | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) textareaRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  }, [editing, draft]);

  function commit(key: keyof TranscriptSections) {
    if (!pairId) {
      setEditing(null);
      return;
    }
    const value = draftRef.current[key].trim() || "Not present";
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    setDraft(next);
    if (sameSections(next, savedRef.current)) {
      setEditing(null);
      return;
    }
    pendingKeyRef.current = key;
    enqueue();
  }

  function enqueue() {
    queueRef.current = queueRef.current.then(flush).catch(() => {});
  }

  async function flush() {
    let snapshot = draftRef.current;
    while (!sameSections(snapshot, savedRef.current)) {
      setSaving(true);
      setError(null);
      try {
        const res = await fetch("/api/gramps/postcards/transcripts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pairId, sections: snapshot }),
        });
        const data = (await res.json()) as {
          sections?: TranscriptSections;
          message?: string;
        };
        if (!res.ok || !data.sections) {
          throw new Error(data.message ?? "Save failed");
        }
        const stored = canonicalSections(data.sections);
        savedRef.current = stored;
        onSaved?.(stored);
        if (sameSections(draftRef.current, snapshot)) {
          if (!sameSections(stored, snapshot)) {
            draftRef.current = stored;
            setDraft(stored);
          }
          setEditing((current) =>
            current === pendingKeyRef.current ? null : current,
          );
          break;
        }
        snapshot = draftRef.current;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed");
        break;
      } finally {
        setSaving(false);
      }
    }
  }

  return (
    <section className="space-y-3 border-t border-border pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">Transcription</h2>
        {saving ? (
          <p className="text-xs text-muted-foreground">Saving…</p>
        ) : null}
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {TRANSCRIPT_FIELD_LABELS.map((field) => (
        <div key={field.key} className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {field.label}
          </p>
          {editing === field.key ? (
            <textarea
              ref={textareaRef}
              value={draft[field.key]}
              rows={Math.max(1, draft[field.key].split("\n").length)}
              onChange={(event) => {
                const next = { ...draftRef.current, [field.key]: event.target.value };
                draftRef.current = next;
                setDraft(next);
              }}
              onBlur={() => commit(field.key)}
              className={cn(
                "w-full resize-none overflow-hidden rounded-md border border-input bg-background px-2 py-1.5 text-sm",
                error && "border-destructive",
              )}
            />
          ) : (
            <p
              className="cursor-text whitespace-pre-wrap break-words text-sm"
              role="button"
              tabIndex={0}
              onClick={() => setEditing(field.key)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setEditing(field.key);
                }
              }}
            >
              {draft[field.key]}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
