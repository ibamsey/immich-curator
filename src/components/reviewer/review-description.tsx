"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeAssetDetail } from "@/lib/assets/grid-asset";
import { cn } from "@/lib/utils";
import type { ImmichAssetWithEnrichment } from "@/lib/immich/types";

type ReviewDescriptionProps = {
  asset: ImmichAssetWithEnrichment;
  onAssetUpdated: (asset: ImmichAssetWithEnrichment) => void;
};

function descriptionText(asset: ImmichAssetWithEnrichment): string {
  return asset.description ?? asset.exifInfo?.description ?? "";
}

export function ReviewDescription({
  asset,
  onAssetUpdated,
}: ReviewDescriptionProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(descriptionText(asset));
  const savedRef = useRef(descriptionText(asset));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) textareaRef.current?.focus();
  }, [editing]);

  const saveIfChanged = useCallback(async () => {
    if (saving) return;
    if (draft === savedRef.current) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/immich/assets/${asset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: draft }),
      });
      const data = (await res.json()) as ImmichAssetWithEnrichment & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Save failed");
      }
      const enriched = normalizeAssetDetail(
        data as unknown as Record<string, unknown>,
      );
      const saved = descriptionText(enriched);
      savedRef.current = saved;
      setDraft(saved);
      onAssetUpdated(enriched);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }, [asset.id, draft, onAssetUpdated, saving]);

  return (
    <section className="space-y-1.5">
      <h2 className="text-sm font-medium">Description</h2>
      {editing ? (
        <textarea
          ref={textareaRef}
          value={draft}
          disabled={saving}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void saveIfChanged()}
          rows={5}
          className={cn(
            "w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm",
            error && "border-destructive",
          )}
          placeholder="What is this photo of?"
        />
      ) : (
        <button
          type="button"
          className="w-full rounded-md border border-transparent px-2 py-1.5 text-left text-sm hover:bg-muted/60"
          onClick={() => setEditing(true)}
        >
          {draft.trim() ? (
            <span className="whitespace-pre-wrap">{draft}</span>
          ) : (
            <span className="text-muted-foreground">
              Click to add a description
            </span>
          )}
        </button>
      )}
      {saving ? (
        <p className="text-xs text-muted-foreground">Saving…</p>
      ) : error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : null}
    </section>
  );
}
