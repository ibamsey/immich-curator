"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ImmichActivity } from "@/lib/immich/types";

type ReviewCommentsProps = {
  albumId: string;
  assetId: string;
  targetUserId: string | null;
};

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function authorLabel(activity: ImmichActivity): string {
  return activity.user.name?.trim() || activity.user.email || "Unknown user";
}

export function ReviewComments({
  albumId,
  assetId,
  targetUserId,
}: ReviewCommentsProps) {
  const [activities, setActivities] = useState<ImmichActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const postingRef = useRef(false);

  const load = useCallback(() => {
    const q = new URLSearchParams({ albumId, assetId });
    return fetch(`/api/immich/activities?${q.toString()}`).then(async (res) => {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load comments");
      }
      return (data.activities ?? []) as ImmichActivity[];
    });
  }, [albumId, assetId]);

  useEffect(() => {
    let cancelled = false;
    void load()
      .then((items) => {
        if (!cancelled) {
          setActivities(items);
          setLoading(false);
          setError(null);
        }
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setError(e.message);
          setActivities([]);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  async function saveOnBlur() {
    const text = draft.trim();
    if (!text || postingRef.current) return;
    postingRef.current = true;
    setPosting(true);
    setError(null);
    try {
      const res = await fetch("/api/immich/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          albumId,
          assetId,
          comment: text,
          actor: "target",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to post comment");
        return;
      }
      setDraft((current) => (current.trim() === text ? "" : current));
      const items = await load();
      setActivities(items);
    } catch {
      setError("Failed to post comment");
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  }

  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">Comments</h2>
        {posting ? (
          <p className="text-xs text-muted-foreground">Saving…</p>
        ) : null}
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void saveOnBlur()}
        rows={3}
        placeholder="Add a comment…"
        aria-label="Add a comment"
        className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
      />
      {loading ? (
        <p className="text-xs text-muted-foreground">Loading comments…</p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <ul className="max-h-48 space-y-2 overflow-y-auto">
        {activities.map((activity) => {
          const isOwn = targetUserId && activity.user.id === targetUserId;
          return (
            <li
              key={activity.id}
              className="rounded-md border border-border bg-muted/30 px-2 py-2 text-sm"
            >
              <p className="font-medium leading-tight">
                {authorLabel(activity)}
                {isOwn ? (
                  <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
                    You
                  </span>
                ) : null}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {formatWhen(activity.createdAt)}
              </p>
              <p className="mt-1 whitespace-pre-wrap">{activity.comment}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
