"use client";

import { useEffect, useMemo, useState } from "react";
import { parsePostcardFileName } from "@/lib/assets/postcard-pair";
import type { TranscriptSections } from "@/lib/postcards/sections";

/** Transcripts for the postcard filenames already loaded, keyed by pair id. */
export function usePostcardTranscripts(
  fileNames: readonly string[],
  refreshKey = 0,
): Record<string, TranscriptSections> {
  const pairKey = useMemo(() => {
    const ids = new Set<string>();
    for (const name of fileNames) {
      const parsed = parsePostcardFileName(name);
      if (parsed) ids.add(parsed.stamp);
    }
    return [...ids].sort().join(",");
  }, [fileNames]);
  const [transcripts, setTranscripts] = useState<Record<string, TranscriptSections>>(
    {},
  );

  useEffect(() => {
    if (!pairKey) return;
    let cancelled = false;
    void fetch("/api/gramps/postcards/transcripts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairIds: pairKey.split(",") }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { transcripts?: Record<string, TranscriptSections> } | null) => {
        if (!cancelled) setTranscripts(data?.transcripts ?? {});
      })
      .catch(() => {
        if (!cancelled) setTranscripts({});
      });
    return () => {
      cancelled = true;
    };
  }, [pairKey, refreshKey]);

  return transcripts;
}
