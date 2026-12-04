"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AssetQueryGroup,
  GridQuery,
  GridQueryScope,
} from "@/lib/assets/grid-query-types";
import { DEFAULT_GRID_QUERY } from "@/lib/assets/grid-query-types";
import type { GridAsset } from "@/lib/assets/grid-asset";
import {
  GRID_PAGE_SIZE,
  appendAssets,
  mergeQueryGroups,
} from "@/lib/assets/grid-page";

type QueryResponse = {
  assets: GridAsset[];
  total: number;
  groups: AssetQueryGroup[] | null;
  hasMore?: boolean;
};

function loadStoredQuery(
  storageKey: string | null,
  baseQuery: GridQuery,
): GridQuery {
  if (!storageKey || typeof window === "undefined") return baseQuery;
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return baseQuery;
    const parsed = JSON.parse(raw) as Partial<GridQuery>;
    return {
      ...baseQuery,
      ...parsed,
      sort: { ...baseQuery.sort, ...parsed.sort },
      filters: parsed.filters ?? baseQuery.filters,
    };
  } catch {
    return baseQuery;
  }
}

export function useAssetGridQuery(
  scope: GridQueryScope,
  storageKey: string | null,
  options?: {
    persistQuery?: boolean;
    defaultQuery?: GridQuery;
    enabled?: boolean;
  },
) {
  const baseQuery = options?.defaultQuery ?? DEFAULT_GRID_QUERY;
  const persistQuery = options?.persistQuery !== false && storageKey != null;
  const enabled = options?.enabled !== false;
  const [query, setQueryState] = useState<GridQuery>(() =>
    loadStoredQuery(persistQuery ? storageKey : null, baseQuery),
  );
  const [assets, setAssets] = useState<GridAsset[]>([]);
  const [groups, setGroups] = useState<AssetQueryGroup[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [fetchGeneration, setFetchGeneration] = useState(0);

  const scopeRef = useRef(scope);
  const queryRef = useRef(query);
  const assetsRef = useRef<GridAsset[]>([]);
  const groupsRef = useRef<AssetQueryGroup[] | null>(null);
  const hasMoreRef = useRef(false);
  const loadingRef = useRef(enabled);
  const loadingMoreRef = useRef(false);
  const pageRef = useRef(1);
  const requestRef = useRef(0);

  const removeAsset = useCallback((assetId: string) => {
    const nextAssets = assetsRef.current.filter((asset) => asset.id !== assetId);
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
    const prevGroups = groupsRef.current;
    if (prevGroups) {
      const nextGroups = prevGroups
        .map((group) => ({
          ...group,
          assets: group.assets.filter((asset) => asset.id !== assetId),
        }))
        .filter((group) => group.assets.length > 0);
      const resolved = nextGroups.length > 0 ? nextGroups : null;
      groupsRef.current = resolved;
      setGroups(resolved);
    }
    setTotal((count) => Math.max(0, count - 1));
  }, []);

  const refetch = useCallback(() => {
    setFetchGeneration((generation) => generation + 1);
  }, []);

  const setQuery = useCallback(
    (next: GridQuery | ((prev: GridQuery) => GridQuery)) => {
      setQueryState((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        if (persistQuery && storageKey) {
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(resolved));
          } catch {
            /* ignore */
          }
        }
        return resolved;
      });
    },
    [persistQuery, storageKey],
  );

  const scopeKey =
    scope.mode === "album"
      ? `album:${scope.albumId}`
      : `personShared:${scope.personId}`;
  const queryKey = JSON.stringify(query);

  const requestPage = useCallback(async (page: number, signal?: AbortSignal) => {
    const res = await fetch("/api/immich/assets/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: scopeRef.current,
        query: queryRef.current,
        page,
        size: GRID_PAGE_SIZE,
      }),
      signal,
    });
    if (!res.ok) throw new Error("Query failed");
    return (await res.json()) as QueryResponse;
  }, []);

  const applyPage = useCallback((data: QueryResponse, mode: "replace" | "append") => {
    const hasNext = Boolean(data.hasMore);
    if (mode === "replace") {
      assetsRef.current = data.assets;
      groupsRef.current = data.groups;
      hasMoreRef.current = hasNext;
      pageRef.current = 1;
      setAssets(data.assets);
      setGroups(data.groups);
      setTotal(data.total);
      setHasMore(hasNext);
      return;
    }
    const prev = assetsRef.current;
    const nextAssets = appendAssets(prev, data.assets);
    if (data.assets.length > 0 && nextAssets.length === prev.length) {
      hasMoreRef.current = false;
      setHasMore(false);
      return;
    }
    const nextGroups = mergeQueryGroups(groupsRef.current, data.groups);
    assetsRef.current = nextAssets;
    groupsRef.current = nextGroups;
    hasMoreRef.current = hasNext;
    setAssets(nextAssets);
    setGroups(nextGroups);
    setTotal(data.total);
    setHasMore(hasNext);
  }, []);

  useEffect(() => {
    scopeRef.current = scope;
    queryRef.current = query;
    if (!enabled) {
      requestRef.current += 1;
      loadingRef.current = false;
      return;
    }

    const requestId = ++requestRef.current;
    const controller = new AbortController();
    loadingRef.current = true;
    loadingMoreRef.current = false;
    hasMoreRef.current = false;
    pageRef.current = 1;

    requestPage(1, controller.signal)
      .then((data) => {
        if (requestId !== requestRef.current) return;
        loadingRef.current = false;
        applyPage(data, "replace");
        setError(null);
        setLoadMoreError(null);
        setLoading(false);
        setLoadingMore(false);
      })
      .catch((e: Error) => {
        if (requestId !== requestRef.current) return;
        if (e.name === "AbortError") return;
        loadingRef.current = false;
        assetsRef.current = [];
        groupsRef.current = null;
        hasMoreRef.current = false;
        setAssets([]);
        setGroups(null);
        setTotal(0);
        setHasMore(false);
        setError(e.message ?? "Query failed");
        setLoading(false);
      });

    return () => {
      loadingRef.current = true;
      controller.abort();
    };
    // scopeKey/queryKey stand in for scope and query so a new object identity does not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [applyPage, enabled, fetchGeneration, queryKey, requestPage, scopeKey]);

  const loadMore = useCallback(() => {
    if (!enabled || loadingRef.current || loadingMoreRef.current || !hasMoreRef.current) {
      return;
    }
    const requestId = requestRef.current;
    const page = pageRef.current + 1;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    requestPage(page)
      .then((data) => {
        if (requestId !== requestRef.current) return;
        pageRef.current = page;
        applyPage(data, "append");
      })
      .catch((e: Error) => {
        if (requestId !== requestRef.current) return;
        setLoadMoreError(e.message ?? "Query failed");
      })
      .finally(() => {
        if (requestId !== requestRef.current) return;
        loadingMoreRef.current = false;
        setLoadingMore(false);
      });
  }, [applyPage, enabled, requestPage]);

  return {
    query,
    setQuery,
    assets,
    groups,
    total,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMoreError,
    loadMore,
    removeAsset,
    refetch,
  };
}
