"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";
import { InvestigationFindingsPanel } from "@/components/investigations/investigation-findings-panel";
import { InvestigationFormFields } from "@/components/investigations/investigation-form-fields";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  briefToForm,
  emptyInvestigationForm,
  formToBrief,
  type InvestigationFormState,
} from "@/lib/deduction/investigation-form";
import type { InvestigationRecord } from "@/lib/deduction/types";

type InvestigationEditorModalProps = {
  open: boolean;
  investigation: InvestigationRecord | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (investigation: InvestigationRecord) => void;
  onDeleted: (id: string) => void;
};

function snapshotOf(form: InvestigationFormState): string {
  return JSON.stringify(form);
}

export function InvestigationEditorModal({
  open,
  investigation,
  onOpenChange,
  onSaved,
  onDeleted,
}: InvestigationEditorModalProps) {
  if (!open) return null;
  return (
    <EditorBody
      key={investigation?.id ?? "new"}
      investigation={investigation}
      onOpenChange={onOpenChange}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />
  );
}

function EditorBody({
  investigation,
  onOpenChange,
  onSaved,
  onDeleted,
}: Omit<InvestigationEditorModalProps, "open">) {
  const initialForm = investigation
    ? briefToForm(investigation.brief)
    : emptyInvestigationForm();
  const [form, setForm] = useState(initialForm);
  const [baseline, setBaseline] = useState(() => snapshotOf(initialForm));
  const [saving, setSaving] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState<"brief" | "findings">("brief");

  const isNew = investigation == null;
  const dirty = snapshotOf(form) !== baseline;
  const title = isNew
    ? "New investigation"
    : investigation.title || "Investigation";

  function requestClose() {
    if (dirty && !saving && !deleting) {
      setDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }

  async function save(options?: {
    activate?: boolean;
  }): Promise<InvestigationRecord | null> {
    const titleText = form.title.trim();
    if (!titleText) {
      setError("Title is required.");
      return null;
    }
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      const brief = formToBrief({ ...form, title: titleText });
      const activate = options?.activate ?? false;
      const res = isNew
        ? await fetch("/api/investigations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ brief, activate }),
          })
        : await fetch(`/api/investigations/${investigation.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ brief, activate }),
          });
      const data = (await res.json()) as InvestigationRecord & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save investigation.");
        return null;
      }
      const nextForm = briefToForm(data.brief);
      setBaseline(snapshotOf(nextForm));
      setForm(nextForm);
      setStatus(options?.activate ? "Saved and set active." : "Saved.");
      onSaved(data);
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save investigation.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleActivate() {
    setActivating(true);
    setError(null);
    try {
      if (dirty || isNew) {
        await save({ activate: true });
        return;
      }
      if (!investigation) return;
      const res = await fetch(`/api/investigations/${investigation.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activate: true }),
      });
      const data = (await res.json()) as InvestigationRecord & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not activate investigation.");
        return;
      }
      setStatus("Set active.");
      onSaved(data);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not activate investigation.",
      );
    } finally {
      setActivating(false);
    }
  }

  async function handleDelete() {
    if (!investigation) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/investigations/${investigation.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not delete investigation.");
        return;
      }
      setDeleteOpen(false);
      onDeleted(investigation.id);
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete investigation.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-black/50 supports-backdrop-filter:backdrop-blur-sm"
        className="top-3 left-3 flex h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-none"
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="truncate text-base">{title}</DialogTitle>
              <DialogDescription>
                {isNew
                  ? "Create a deduction brief. Empty fields mean no limit on that axis."
                  : tab === "findings"
                    ? `Say “continue ${investigation.ref}” in Cursor to revisit.`
                    : "Edit the stored brief. Tightening it does not delete evidence or hypotheses."}
              </DialogDescription>
              {investigation?.ref ? (
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {investigation.ref}
                  <button
                    type="button"
                    className="ml-2 underline"
                    onClick={() => void navigator.clipboard.writeText(investigation.ref)}
                  >
                    Copy
                  </button>
                </p>
              ) : null}
              {!isNew ? (
                <div className="mt-2 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={tab === "brief" ? "default" : "outline"}
                    onClick={() => setTab("brief")}
                  >
                    Brief
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={tab === "findings" ? "default" : "outline"}
                    onClick={() => setTab("findings")}
                  >
                    Findings
                  </Button>
                </div>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              onClick={requestClose}
            >
              <XIcon />
            </Button>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {tab === "findings" && investigation ? (
            <InvestigationFindingsPanel investigationId={investigation.id} />
          ) : (
            <InvestigationFormFields form={form} onChange={setForm} />
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-muted/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-h-5 text-xs">
            {error ? (
              <span className="text-destructive">{error}</span>
            ) : status ? (
              <span className="text-muted-foreground">{status}</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {!isNew ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={saving || deleting}
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={
                saving ||
                deleting ||
                activating ||
                Boolean(investigation?.active && !dirty && !isNew)
              }
              onClick={() => void handleActivate()}
            >
              {investigation?.active ? "Active" : "Set active"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving || deleting}
              onClick={requestClose}
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving || deleting || !form.title.trim()}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard unsaved changes?"
        description="Edits to this investigation have not been saved."
        confirmLabel="Discard"
        confirmVariant="destructive"
        elevated
        onConfirm={() => {
          setDiscardOpen(false);
          onOpenChange(false);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this investigation?"
        description="Evidence, hypotheses, and questions stay in the ledger but will no longer belong to this brief."
        confirmLabel="Delete"
        confirmVariant="destructive"
        loading={deleting}
        elevated
        onConfirm={() => void handleDelete()}
      />
    </Dialog>
  );
}
