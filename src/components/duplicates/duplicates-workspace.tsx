"use client";

import { useCallback, useState } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DuplicateAssetCard } from "@/components/duplicates/duplicate-asset-card";
import type { ShellContext } from "@/lib/server/shell-context";
import {
  defaultKeepId,
  removalActionLabel,
  type DuplicateCardGroup,
  type DuplicateDiscardPlan,
} from "@/lib/duplicates/discard-plan";

type DuplicatesWorkspaceProps = {
  shell: ShellContext;
  initialGroups: DuplicateCardGroup[];
};

type PendingDiscard = {
  plan: DuplicateDiscardPlan;
  removeLabel: string;
  keepLabel: string;
};

export function DuplicatesWorkspace({
  shell,
  initialGroups,
}: DuplicatesWorkspaceProps) {
  const [groups, setGroups] = useState<DuplicateCardGroup[]>(initialGroups);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingDiscard | null>(null);
  const [discardingId, setDiscardingId] = useState<string | null>(null);
  const [keepChoice, setKeepChoice] = useState<Record<string, string>>({});

  const keepIdFor = useCallback(
    (group: DuplicateCardGroup) => {
      const chosen = keepChoice[group.duplicateId];
      if (chosen && group.assets.some((asset) => asset.id === chosen)) {
        return chosen;
      }
      return defaultKeepId(group);
    },
    [keepChoice],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/immich/duplicates");
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          data && typeof data === "object" && "error" in data
            ? String((data as { error: string }).error)
            : `Request failed (${res.status})`;
        throw new Error(msg);
      }
      if (!Array.isArray(data)) {
        throw new Error("Invalid duplicate list response.");
      }
      setGroups(data as DuplicateCardGroup[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load duplicates.");
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const applyRemoveAsset = useCallback((duplicateId: string, assetId: string) => {
    setGroups((prev) => {
      const next: DuplicateCardGroup[] = [];
      for (const group of prev) {
        if (group.duplicateId !== duplicateId) {
          next.push(group);
          continue;
        }
        const assets = group.assets.filter((asset) => asset.id !== assetId);
        if (assets.length >= 2) {
          next.push({
            ...group,
            assets,
            suggestedKeepAssetIds: group.suggestedKeepAssetIds?.filter(
              (id) => id !== assetId,
            ),
          });
        }
      }
      return next;
    });
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!pending) return;
    const { plan } = pending;
    setDiscardingId(plan.removeAssetId);
    try {
      const res = await fetch("/api/immich/duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: plan.removeAssetId,
          keepAssetId: plan.keepAssetId,
        }),
      });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          body && typeof body === "object" && "error" in body
            ? String((body as { error: string }).error)
            : `Remove failed (${res.status})`;
        throw new Error(msg);
      }
      const group = groups.find((item) =>
        item.assets.some((asset) => asset.id === plan.removeAssetId),
      );
      if (group) applyRemoveAsset(group.duplicateId, plan.removeAssetId);
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Remove failed.");
      if (pending.plan.blockedReason) {
        setPending(null);
        void load();
      }
    } finally {
      setDiscardingId(null);
    }
  }, [pending, groups, applyRemoveAsset, load]);

  return (
    <AppShell
      targetEmail={shell.targetEmail}
      connectionOk={shell.connectionOk}
      headerTitle="Duplicates"
      headerSubtitle={
        loading
          ? "Loading…"
          : error
            ? "Error"
            : `${groups.length} suspected group${groups.length === 1 ? "" : "s"}`
      }
    >
      <div className="p-4 md:p-6">
        <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
          In each group, one photo is the one you are keeping. On the other
          copies, the card lists anything that will be copied onto that photo
          before the file is deleted. If the list is empty, only the file is
          deleted. Import tags and the scan clock stay with the file.
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void load()}
          >
            Refresh
          </Button>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        {loading && groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">Loading duplicates…</p>
        ) : null}

        {!loading && groups.length === 0 && !error ? (
          <p className="text-sm text-muted-foreground">
            No suspected duplicates right now. Run duplicate detection in
            Immich if your server supports it.
          </p>
        ) : null}

        <ul className="flex flex-col gap-6">
          {groups.map((group) => {
            const keepId = keepIdFor(group);
            const keep = group.assets.find((asset) => asset.id === keepId);
            return (
              <li
                key={group.duplicateId}
                className="rounded-lg border border-border bg-card p-3 shadow-sm"
              >
                <p className="mb-3 text-sm">
                  Keeping{" "}
                  <span className="font-medium">
                    {keep?.originalFileName ?? "one photo"}
                  </span>
                  . Other copies can be removed. Anything only they have is
                  copied onto this file first.
                </p>
                <div className="flex flex-wrap items-stretch gap-3">
                  {group.assets.map((asset) => (
                    <DuplicateAssetCard
                      key={asset.id}
                      group={group}
                      asset={asset}
                      keepAssetId={keepId ?? asset.id}
                      busy={discardingId === asset.id}
                      onKeep={() =>
                        setKeepChoice((current) => ({
                          ...current,
                          [group.duplicateId]: asset.id,
                        }))
                      }
                      onDiscard={(plan) => {
                        setPending({
                          plan,
                          removeLabel: asset.originalFileName,
                          keepLabel: keep?.originalFileName ?? "the kept photo",
                        });
                      }}
                    />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <ConfirmDialog
        open={pending != null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending
            ? `${removalActionLabel(pending.plan)}?`
            : ""
        }
        description={
          pending?.plan.blockedReason
            ? `${pending.removeLabel} stays. A named face on it cannot be placed on ${pending.keepLabel}, the photo you are keeping. Anything else listed below is still copied.`
            : pending?.plan.needsMerge
              ? `${pending.removeLabel} will be deleted. First, the details below are copied onto ${pending.keepLabel}, the photo you are keeping. This cannot be undone.`
              : pending
                ? `${pending.removeLabel} will be deleted. ${pending.keepLabel}, the photo you are keeping, already has this copy's description, faces, and catalogue tags. Nothing is copied. This cannot be undone.`
                : ""
        }
        confirmLabel={pending ? removalActionLabel(pending.plan) : "Delete"}
        cancelLabel="Cancel"
        confirmVariant="destructive"
        loading={discardingId != null}
        onConfirm={() => void handleConfirm()}
      >
        {pending && pending.plan.summary.length > 0 ? (
          <ul>
            {pending.plan.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
      </ConfirmDialog>
    </AppShell>
  );
}
