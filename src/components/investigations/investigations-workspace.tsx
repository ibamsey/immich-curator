"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import { InvestigationCard } from "@/components/investigations/investigation-card";
import { InvestigationEditorModal } from "@/components/investigations/investigation-editor-modal";
import { Button } from "@/components/ui/button";
import type { ShellContext } from "@/lib/server/shell-context";
import type { InvestigationRecord } from "@/lib/deduction/types";

type InvestigationsWorkspaceProps = {
  shell: ShellContext;
  initialInvestigations: InvestigationRecord[];
  initialId: string | null;
  initialNew: boolean;
};

function investigationsHref(id?: string | null, isNew?: boolean): string {
  if (isNew) return "/curator/investigations?new=1";
  if (id) return `/curator/investigations?id=${encodeURIComponent(id)}`;
  return "/curator/investigations";
}

export function InvestigationsWorkspace({
  shell,
  initialInvestigations,
  initialId,
  initialNew,
}: InvestigationsWorkspaceProps) {
  const router = useRouter();
  const initialFound =
    !initialNew &&
    Boolean(initialId) &&
    initialInvestigations.some((row) => row.id === initialId);
  const [investigations, setInvestigations] = useState(initialInvestigations);
  const [editorOpen, setEditorOpen] = useState(Boolean(initialNew || initialFound));
  const [creating, setCreating] = useState(initialNew);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialFound ? initialId : null,
  );

  const selected = useMemo(
    () => investigations.find((row) => row.id === selectedId) ?? null,
    [investigations, selectedId],
  );

  const syncUrl = useCallback(
    (id?: string | null, isNew?: boolean) => {
      const href = investigationsHref(id, isNew);
      const current = `${window.location.pathname}${window.location.search}`;
      if (current === href) return;
      router.replace(href, { scroll: false });
    },
    [router],
  );

  function openExisting(id: string) {
    setCreating(false);
    setSelectedId(id);
    setEditorOpen(true);
    syncUrl(id);
  }

  function openNew() {
    setCreating(true);
    setSelectedId(null);
    setEditorOpen(true);
    syncUrl(null, true);
  }

  function handleSaved(row: InvestigationRecord) {
    setInvestigations((current) => {
      const without = current.filter((item) => item.id !== row.id);
      const next = row.active
        ? without.map((item) => ({ ...item, active: false }))
        : without;
      return [row, ...next].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    });
    setCreating(false);
    setSelectedId(row.id);
    syncUrl(row.id);
  }

  function handleDeleted(id: string) {
    setInvestigations((current) => current.filter((item) => item.id !== id));
    setSelectedId(null);
    setCreating(false);
  }

  const subtitle =
    investigations.length === 0
      ? "No briefs yet"
      : `${investigations.length} brief${investigations.length === 1 ? "" : "s"}`;

  return (
    <AppShell
      targetEmail={shell.targetEmail}
      connectionOk={shell.connectionOk}
      headerTitle="Investigations"
      headerSubtitle={subtitle}
    >
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Deduction briefs. The active one is what the identification tools use.
          </p>
          <Button type="button" size="sm" onClick={openNew}>
            <Plus data-icon="inline-start" />
            New investigation
          </Button>
        </div>

        {investigations.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
            <p className="text-sm font-medium">No investigations yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Create a brief for a family, place, date window, or pouch of prints.
              Empty fields mean the whole library and the whole tree.
            </p>
            <Button type="button" className="mt-4" onClick={openNew}>
              <Plus data-icon="inline-start" />
              New investigation
            </Button>
          </div>
        ) : (
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4"
            role="list"
          >
            {investigations.map((row) => (
              <div key={row.id} role="listitem">
                <InvestigationCard
                  investigation={row}
                  selected={row.id === selectedId && editorOpen}
                  onSelect={() => openExisting(row.id)}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <InvestigationEditorModal
        open={editorOpen}
        investigation={creating ? null : selected}
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) {
            setCreating(false);
            setSelectedId(null);
            syncUrl(null);
          }
        }}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
      />
    </AppShell>
  );
}
