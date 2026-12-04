"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { MultiAssetActionBodyProps } from "@/lib/assets/multi-asset-action-types";
import type { PostcardPartition } from "@/lib/postcards/eligibility";

type SendMode = "batch" | "sync";

function countLine(count: number, singular: string, plural: string): string | null {
  if (count === 0) return null;
  return `${count} ${count === 1 ? singular : plural}`;
}

export function BulkTranscribeActionBody({
  assetIds,
  onDone,
}: MultiAssetActionBodyProps) {
  const selectionKey = assetIds.join(",");
  const [previewNonce, setPreviewNonce] = useState(0);
  const requestKey = `${selectionKey}:${previewNonce}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    preview: PostcardPartition | null;
    error: string | null;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [noticeKey, setNoticeKey] = useState(selectionKey);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [confirmMode, setConfirmMode] = useState<SendMode | null>(null);
  if (noticeKey !== selectionKey) {
    setNoticeKey(selectionKey);
    setNotice(null);
    setProgress(null);
    setSendError(null);
  }

  useEffect(() => {
    if (!selectionKey) return;
    const key = requestKey;
    let cancelled = false;
    void fetch("/api/postcards/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetIds: selectionKey.split(","), mode: "preview" }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | (PostcardPartition & { error?: string })
          | null;
        if (cancelled) return;
        if (!res.ok || !data || !Array.isArray(data.eligible)) {
          setLoaded({
            key,
            preview: null,
            error: data?.error ?? "Could not check the selection",
          });
          return;
        }
        setLoaded({ key, preview: data, error: null });
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({ key, preview: null, error: "Could not check the selection" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, selectionKey]);

  const preview = loaded?.key === requestKey ? loaded.preview : null;
  const error = loaded?.key === requestKey ? loaded.error : null;
  const loading = Boolean(selectionKey) && loaded?.key !== requestKey;
  const eligibleCount = preview?.eligible.length ?? 0;
  const busy = loading || pending;
  const lines = preview
    ? [
        countLine(eligibleCount, "postcard will be sent", "postcards will be sent"),
        countLine(
          preview.skippedTranscribed.length,
          "already transcribed",
          "already transcribed",
        ),
        countLine(
          preview.skippedSubmitted.length,
          "still submitted",
          "still submitted",
        ),
        countLine(preview.skippedNotPostcard, "is not a postcard", "are not postcards"),
        countLine(
          preview.skippedUnresolved,
          "has no message side",
          "have no message side",
        ),
      ].filter((line): line is string => Boolean(line))
    : [];

  async function sendBatch() {
    setPending(true);
    setSendError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/postcards/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetIds, mode: "batch" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        batchId?: string | null;
        submitted?: number;
      };
      if (!res.ok) {
        setSendError(data.error ?? "Could not send the batch");
        return;
      }
      if (!data.batchId) {
        setNotice("No postcards to send");
        return;
      }
      setNotice(
        `Submitted batch ${data.batchId} with ${data.submitted ?? eligibleCount} card(s). Transcripts appear after npm run postcards:import.`,
      );
      onDone();
      setPreviewNonce((nonce) => nonce + 1);
    } catch {
      setSendError("Could not send the batch");
    } finally {
      setPending(false);
    }
  }

  async function sendSync() {
    const cards = preview?.eligible ?? [];
    setPending(true);
    setSendError(null);
    setNotice(null);
    const failures: string[] = [];
    try {
      for (let index = 0; index < cards.length; index += 1) {
        const card = cards[index];
        if (!card) continue;
        setProgress(`Reading ${index + 1} of ${cards.length}`);
        try {
          const res = await fetch("/api/postcards/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ assetIds: [card.assetId], mode: "sync" }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            stored?: boolean;
            pairId?: string;
          };
          if (!res.ok || data.stored === false) {
            failures.push(data.error ?? data.pairId ?? card.pairId);
          }
        } catch {
          failures.push(card.pairId);
        }
      }
      setProgress(null);
      setNotice(
        failures.length === 0
          ? `Stored ${cards.length} transcript${cards.length === 1 ? "" : "s"}.`
          : `Stored ${cards.length - failures.length} of ${cards.length}. Not stored: ${failures.join(", ")}.`,
      );
      onDone();
      setPreviewNonce((nonce) => nonce + 1);
    } finally {
      setPending(false);
    }
  }

  const confirmCount = eligibleCount;
  const confirmTitle =
    confirmMode === "batch" ? "Send as a batch" : "Read one at a time";
  const confirmDescription =
    confirmMode === "batch"
      ? `Send ${confirmCount} postcard${confirmCount === 1 ? "" : "s"} as a batch. Import the batch before the transcripts appear.`
      : `Read ${confirmCount} postcard${confirmCount === 1 ? "" : "s"} one at a time. Keep this tab open. Each finished transcript is stored immediately.`;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Send the message side of each selected postcard. Cards that already
        have a transcript are left out.
      </p>
      {loading ? (
        <p className="text-xs text-muted-foreground">Checking the selection…</p>
      ) : (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={busy || eligibleCount === 0}
          onClick={() => setConfirmMode("batch")}
        >
          Send as a batch
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy || eligibleCount === 0}
          onClick={() => setConfirmMode("sync")}
        >
          Read one at a time
        </Button>
      </div>
      {progress ? <p className="text-xs text-muted-foreground">{progress}</p> : null}
      {notice ? <p className="text-xs text-muted-foreground">{notice}</p> : null}
      {sendError || error ? (
        <p className="text-xs text-destructive">{sendError ?? error}</p>
      ) : null}
      <ConfirmDialog
        open={confirmMode !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirmMode(null);
        }}
        title={confirmTitle}
        description={confirmDescription}
        confirmLabel={confirmTitle}
        loading={pending}
        onConfirm={() => {
          const mode = confirmMode;
          setConfirmMode(null);
          if (mode === "batch") void sendBatch();
          if (mode === "sync") void sendSync();
        }}
      />
    </div>
  );
}
