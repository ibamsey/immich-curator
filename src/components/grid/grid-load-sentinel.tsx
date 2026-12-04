"use client";

import { useEffect, useRef } from "react";

type GridLoadSentinelProps = {
  hasMore: boolean;
  loadingMore: boolean;
  error: string | null;
  onLoadMore: () => void;
};

function scrollParent(el: HTMLElement): Element | null {
  let node = el.parentElement;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}

/** Requests the next grid page when this marker nears the scrollport. */
export function GridLoadSentinel({
  hasMore,
  loadingMore,
  error,
  onLoadMore,
}: GridLoadSentinelProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore || loadingMore || error) return;
    const root = scrollParent(el);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      { root, rootMargin: "480px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [error, hasMore, loadingMore, onLoadMore]);

  if (!hasMore && !loadingMore && !error) return null;

  return (
    <div ref={ref} className="py-4 text-center text-sm text-muted-foreground">
      {error ? (
        <button
          type="button"
          className="underline"
          onClick={onLoadMore}
        >
          Could not load more photos. Try again.
        </button>
      ) : (
        "Loading more photos…"
      )}
    </div>
  );
}
