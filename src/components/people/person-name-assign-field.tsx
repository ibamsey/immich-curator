"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Camera, Link2Off, TreePine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonMergeSuggestionPanel } from "@/components/people/person-merge-suggestion";
import type { ImmichPerson } from "@/lib/immich/types";
import {
  fetchMergeSuggestionIfNeeded,
  type PersonMergeSuggestionRequest,
} from "@/lib/people/person-name-merge-check";
import { notifyGrampsLinksChanged } from "@/lib/gramps/link-changed";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import { cn } from "@/lib/utils";

type CatalogueHit = {
  displayName: string;
  immichPersonId?: string;
  grampsHandle?: string;
  grampsId?: string;
  badges: "immich" | "gramps" | "both" | "unlinked-pair";
};

function CatalogueIcons({ hit }: { hit: CatalogueHit }) {
  const immich = hit.badges !== "gramps";
  const gramps = hit.badges !== "immich";
  return (
    <span className="flex shrink-0 items-center gap-0.5 text-muted-foreground">
      {immich ? <Camera className="size-3" aria-label="Immich" /> : null}
      {gramps ? <TreePine className="size-3" aria-label="Gramps" /> : null}
      {hit.badges === "unlinked-pair" ? (
        <Link2Off className="size-3" aria-label="Not linked" />
      ) : null}
    </span>
  );
}

function hitKey(hit: CatalogueHit): string {
  return hit.immichPersonId ?? hit.grampsHandle ?? hit.displayName;
}

type PersonNameAssignFieldProps = {
  faceId: string;
  assetId?: string;
  cataloguePeople?: ImmichPerson[];
  compact?: boolean;
  inputId?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  error?: string | null;
  onError?: (message: string | null) => void;
  onCancel: () => void;
  onAssigned: (person: ImmichPerson) => void;
  inputStyle?: CSSProperties;
  className?: string;
};

function stubPerson(faceId: string): ImmichPerson {
  return {
    id: faceId,
    name: "",
    birthDate: null,
    thumbnailPath: "",
    isHidden: false,
  };
}

export function PersonNameAssignField({
  faceId,
  assetId,
  cataloguePeople = [],
  compact = false,
  inputId,
  inputRef: inputRefProp,
  disabled = false,
  error = null,
  onError,
  onCancel,
  onAssigned,
  inputStyle,
  className,
}: PersonNameAssignFieldProps) {
  const [name, setName] = useState("");
  const [candidates, setCandidates] = useState<CatalogueHit[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [mergePrompt, setMergePrompt] =
    useState<PersonMergeSuggestionRequest | null>(null);
  const [mergeLoading, setMergeLoading] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [separatedPairs, setSeparatedPairs] = useState<string[]>([]);
  const [portaled, setPortaled] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const inputRef = inputRefProp ?? localInputRef;
  const pendingCreateNameRef = useRef("");
  const blockBlurCancelRef = useRef(false);

  useEffect(() => setPortaled(true), []);

  useEffect(() => {
    blockBlurCancelRef.current = createOpen || mergePrompt != null;
  }, [createOpen, mergePrompt]);

  useEffect(() => {
    queueMicrotask(() => inputRef.current?.focus());
  }, [inputRef]);

  useEffect(
    () => () => {
      if (debounceRef.current != null) {
        window.clearTimeout(debounceRef.current);
      }
    },
    [],
  );

  const searchPeople = useCallback((query: string) => {
    if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (!trimmed) {
      setCandidates([]);
      setListOpen(false);
      return;
    }
    debounceRef.current = window.setTimeout(() => {
      fetch(`/api/gramps/people/search?name=${encodeURIComponent(trimmed)}`)
        .then((res) => (res.ok ? res.json() : []))
        .then((data: CatalogueHit[]) => {
          const next = Array.isArray(data) ? data : [];
          setCandidates(next);
          setListOpen(next.length > 0);
        })
        .catch(() => {
          setCandidates([]);
          setListOpen(false);
        });
    }, 200);
  }, []);

  const assignSelection = useCallback(
    async (body: {
      immichPersonId?: string;
      grampsHandle?: string;
      name?: string;
    }) => {
      if (!assetId) throw new Error("This face has no asset id");
      const res = await fetch("/api/gramps/faces/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceId, assetId, ...body }),
      });
      const data = (await res.json()) as ImmichPerson & { message?: string };
      if (!res.ok) throw new Error(data.message ?? "Save failed");
      return data;
    },
    [assetId, faceId],
  );

  const assignExisting = useCallback(
    async (hit: CatalogueHit) => {
      setSaving(true);
      onError?.(null);
      try {
        onAssigned(
          await assignSelection({
            immichPersonId: hit.badges === "gramps" ? undefined : hit.immichPersonId,
            grampsHandle:
              hit.badges === "immich" || hit.badges === "both"
                ? undefined
                : hit.grampsHandle,
          }),
        );
        if (hit.badges === "gramps" || hit.badges === "unlinked-pair") {
          notifyGrampsLinksChanged();
        }
      } catch (e) {
        onError?.(e instanceof Error ? e.message : "Save failed");
      } finally {
        setSaving(false);
      }
    },
    [assignSelection, onAssigned, onError],
  );

  const createNew = useCallback(async () => {
    const trimmed = pendingCreateNameRef.current || name.trim();
    if (!trimmed) return;
    blockBlurCancelRef.current = true;
    setSaving(true);
    onError?.(null);
    try {
      onAssigned(await assignSelection({ name: trimmed }));
      setCreateOpen(false);
      pendingCreateNameRef.current = "";
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
      blockBlurCancelRef.current = false;
    }
  }, [assignSelection, name, onAssigned, onError]);

  const trimmed = name.trim();
  const exactMatch = candidates.find(
    (p) => p.displayName.trim().toLowerCase() === trimmed.toLowerCase(),
  );

  const submit = useCallback(async () => {
    if (saving || mergeLoading || mergePrompt) return;
    if (!trimmed) {
      onError?.("Enter a name");
      return;
    }
    if (selectedId) {
      const hit = candidates.find((p) => hitKey(p) === selectedId);
      if (hit) await assignExisting(hit);
      return;
    }
    if (exactMatch) {
      await assignExisting(exactMatch);
      return;
    }
    setSaving(true);
    onError?.(null);
    try {
      const suggestion = await fetchMergeSuggestionIfNeeded(
        stubPerson(faceId),
        trimmed,
        cataloguePeople,
      );
      if (suggestion) {
        blockBlurCancelRef.current = true;
        setMergePrompt({
          ...suggestion,
          editingImageUrl: assetId ? assetThumbnailPath(assetId) : undefined,
        });
        return;
      }
      pendingCreateNameRef.current = trimmed;
      blockBlurCancelRef.current = true;
      setCreateOpen(true);
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Name check failed");
    } finally {
      setSaving(false);
    }
  }, [
    assignExisting,
    assetId,
    cataloguePeople,
    exactMatch,
    faceId,
    mergeLoading,
    mergePrompt,
    onError,
    saving,
    selectedId,
    trimmed,
  ]);

  const onKeepSeparate = async () => {
    if (!mergePrompt) return;
    blockBlurCancelRef.current = true;
    setMergeLoading(true);
    onError?.(null);
    try {
      onAssigned(await assignSelection({ name: mergePrompt.newName }));
      setMergePrompt(null);
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Save failed");
    } finally {
      setMergeLoading(false);
      blockBlurCancelRef.current = false;
    }
  };

  const onMergeSamePerson = async (targetPersonId: string) => {
    if (!mergePrompt) return;
    blockBlurCancelRef.current = true;
    setMergeLoading(true);
    onError?.(null);
    try {
      onAssigned(await assignSelection({ immichPersonId: targetPersonId }));
      setMergePrompt(null);
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Save failed");
    } finally {
      setMergeLoading(false);
      blockBlurCancelRef.current = false;
    }
  };

  const inputClass = cn(
    "min-w-0 flex-1 rounded-sm border outline-none focus-visible:ring-1 focus-visible:ring-ring",
    compact
      ? "px-1 py-0 text-[10px] font-medium leading-tight"
      : "px-2 py-1.5 text-sm",
    error ? "border-destructive" : "border-input bg-background",
    className,
  );

  return (
    <>
      <div
        className="relative min-w-0 flex-1"
        data-person-name-assign-root
      >
        <input
          id={inputId}
          ref={inputRef}
          value={name}
          disabled={disabled || saving || mergeLoading}
          aria-label="Assign person to face"
          aria-autocomplete="list"
          aria-expanded={listOpen}
          placeholder={compact ? "Name…" : "Search or new name"}
          style={inputStyle}
          className={inputClass}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            setName(e.target.value);
            setSelectedId(null);
            onError?.(null);
            searchPeople(e.target.value);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setListOpen(false);
              setCreateOpen(false);
              setMergePrompt(null);
              onCancel();
            } else if (e.key === "ArrowDown" && candidates.length > 0) {
              e.preventDefault();
              setListOpen(true);
            }
          }}
          onBlur={() => {
            window.setTimeout(() => {
              if (blockBlurCancelRef.current || saving || mergeLoading) return;
              const active = document.activeElement;
              if (active === inputRef.current) return;
              if (
                active instanceof HTMLElement &&
                (active.closest("[data-person-name-assign-root]") ||
                  active.closest('[data-slot="dialog-content"]') ||
                  active.closest('[data-slot="dialog-overlay"]'))
              ) {
                return;
              }
              setListOpen(false);
              onCancel();
            }, 120);
          }}
        />
        {listOpen && candidates.length > 0 ? (
          <ul
            className={cn(
              "absolute left-0 z-[90] max-h-28 overflow-y-auto rounded-md border border-border bg-popover text-foreground shadow-md",
              compact ? "top-full mt-0.5 min-w-[10rem] text-[10px]" : "top-full mt-1 w-full text-sm",
            )}
            role="listbox"
          >
            {candidates.flatMap((p) => {
              const key = hitKey(p);
              if (p.badges === "unlinked-pair" && separatedPairs.includes(key)) {
                const immich: CatalogueHit = {
                  displayName: p.displayName,
                  immichPersonId: p.immichPersonId,
                  badges: "immich",
                };
                const gramps: CatalogueHit = {
                  displayName: p.displayName,
                  grampsHandle: p.grampsHandle,
                  grampsId: p.grampsId,
                  badges: "gramps",
                };
                return [immich, gramps];
              }
              return [p];
            }).map((p) => (
              <li key={`${p.badges}:${hitKey(p)}`} role="option" aria-selected={selectedId === hitKey(p)}>
                <div className="flex items-center gap-1 px-2 py-1 hover:bg-muted">
                  <button
                    type="button"
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2 text-left",
                      selectedId === hitKey(p) && "bg-muted",
                    )}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(hitKey(p));
                      setName(p.displayName);
                      setListOpen(false);
                      void assignExisting(p);
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">{p.displayName}</span>
                    {p.grampsId ? (
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {p.grampsId}
                      </span>
                    ) : null}
                    <CatalogueIcons hit={p} />
                  </button>
                  {p.badges === "unlinked-pair" ? (
                    <button
                      type="button"
                      className="shrink-0 text-[10px] text-muted-foreground underline"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSeparatedPairs((current) => [...current, hitKey(p)]);
                      }}
                    >
                      Keep separate
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {portaled
        ? createPortal(
            <>
              <ConfirmDialog
                open={createOpen}
                elevated
                onOpenChange={(open) => {
                  setCreateOpen(open);
                  if (!open) {
                    pendingCreateNameRef.current = "";
                    blockBlurCancelRef.current = false;
                  }
                }}
                title="Create new person?"
                description={`No existing person matches "${pendingCreateNameRef.current || trimmed}". Create a new person and assign this face?`}
                confirmLabel="Create"
                loading={saving}
                onConfirm={() => void createNew()}
              />

              <Dialog
                open={mergePrompt != null}
                onOpenChange={(open) => {
                  if (!open) {
                    setMergePrompt(null);
                    blockBlurCancelRef.current = false;
                  }
                }}
              >
                <DialogContent
                  className="z-[100] max-w-md"
                  overlayClassName="z-[100]"
                >
                  <DialogTitle className="sr-only">Similar name found</DialogTitle>
                  {mergePrompt ? (
                    <PersonMergeSuggestionPanel
                      request={mergePrompt}
                      loading={mergeLoading}
                      onDismiss={() => {
                        setMergePrompt(null);
                        blockBlurCancelRef.current = false;
                      }}
                      onKeepSeparate={() => void onKeepSeparate()}
                      onMergeSamePerson={(id) => void onMergeSamePerson(id)}
                    />
                  ) : null}
                </DialogContent>
              </Dialog>
            </>,
            document.body,
          )
        : null}
    </>
  );
}

export function GrampsLinkedFaceControls({
  personId,
  assetId,
}: {
  personId: string;
  assetId: string;
}) {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    fetch(`/api/gramps/links?immichPersonId=${encodeURIComponent(personId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { linked?: boolean } | null) => setLinked(Boolean(data?.linked)))
      .catch(() => setLinked(false));
  }, [personId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const disconnect = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/gramps/links/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: personId, assetId }),
      });
      if (!res.ok) return;
      setLinked(false);
      notifyGrampsLinksChanged();
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/gramps/people/from-immich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: personId, assetId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null;
        setCreateError(data?.message ?? "Could not add this person to Gramps");
        return;
      }
      setCreateError(null);
      setLinked(true);
      notifyGrampsLinksChanged();
    } finally {
      setBusy(false);
    }
  };

  if (linked == null) return null;
  if (linked) {
    return (
      <button
        type="button"
        className="shrink-0 text-[10px] text-muted-foreground underline"
        disabled={busy}
        title="Remove this photo from the Gramps person"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          void disconnect();
        }}
      >
        Disconnect
      </button>
    );
  }
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className="size-5 shrink-0 text-muted-foreground hover:text-foreground"
      disabled={busy}
      title={createError ?? "Create a Gramps person and attach this photo"}
      aria-label="Create a Gramps person and attach this photo"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        void create();
      }}
    >
      <TreePine className="size-3.5" />
    </Button>
  );
}
