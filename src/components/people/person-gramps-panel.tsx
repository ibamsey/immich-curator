"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Camera,
  Check,
  ImageMinus,
  ImagePlus,
  Link2,
  Link2Off,
  TreePine,
  UserPlus,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { notifyGrampsLinksChanged } from "@/lib/gramps/link-changed";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import type { ImmichPerson } from "@/lib/immich/types";
import { personDisplayName } from "@/lib/people/anonymous-person-label";
import { canCreateGrampsPerson } from "@/lib/people/gramps-person-from-name";
import { cn } from "@/lib/utils";

type GrampsHit = {
  displayName: string;
  grampsHandle?: string;
  grampsId?: string;
  badges: "immich" | "gramps" | "both" | "unlinked-pair";
};

type GrampsStatus = {
  linked: boolean;
  grampsHandle: string | null;
  grampsName: string | null;
  attachedAssetIds: string[];
  grampsMediaCount: number;
  grampsId: string | null;
};

type PersonPhoto = {
  id: string;
  originalFileName: string;
  localDateTime: string;
};

type PendingConfirm =
  | { kind: "unlink" }
  | { kind: "add-all"; assetIds: string[] }
  | { kind: "remove"; assetId: string; fileName: string };

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

async function errorMessage(res: Response): Promise<string> {
  const data = (await res.json().catch(() => null)) as { message?: string } | null;
  return data?.message || `Request failed (${res.status})`;
}

export function PersonGrampsPanel({ person }: { person: ImmichPerson }) {
  const [status, setStatus] = useState<GrampsStatus | null>(null);
  const [photos, setPhotos] = useState<PersonPhoto[]>([]);
  const [photoTotal, setPhotoTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkHits, setLinkHits] = useState<GrampsHit[]>([]);
  const [nudge, setNudge] = useState<GrampsHit | null>(null);
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const refresh = useCallback(async () => {
    const [statusRes, photoRes] = await Promise.all([
      fetch(`/api/gramps/links?immichPersonId=${encodeURIComponent(person.id)}`),
      fetch("/api/immich/assets/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: { mode: "personShared", personId: person.id },
          page: 1,
          size: 500,
        }),
      }),
    ]);
    if (!statusRes.ok) throw new Error(await errorMessage(statusRes));
    const next = (await statusRes.json()) as GrampsStatus;
    setStatus(next);
    if (photoRes.ok) {
      const body = (await photoRes.json()) as {
        assets?: PersonPhoto[];
        total?: number;
      };
      setPhotos(Array.isArray(body.assets) ? body.assets : []);
      setPhotoTotal(typeof body.total === "number" ? body.total : null);
    }
    return next;
  }, [person.id]);

  useEffect(() => {
    let cancelled = false;
    refresh()
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Could not load Gramps status");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  useEffect(() => {
    if (status?.linked !== false || !person.name.trim()) {
      setNudge(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/gramps/people/search?name=${encodeURIComponent(person.name)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((hits: GrampsHit[]) => {
        if (cancelled || !Array.isArray(hits)) return;
        const wanted = normalizeName(person.name);
        const matches = hits.filter(
          (hit) =>
            (hit.badges === "gramps" || hit.badges === "unlinked-pair") &&
            normalizeName(hit.displayName) === wanted &&
            hit.grampsHandle,
        );
        setNudge(matches.length === 1 ? matches[0] : null);
      })
      .catch(() => {
        if (!cancelled) setNudge(null);
      });
    return () => {
      cancelled = true;
    };
  }, [person.name, status?.linked]);

  useEffect(() => {
    if (!linkOpen) return;
    const trimmed = linkQuery.trim();
    if (!trimmed) {
      setLinkHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/gramps/people/search?name=${encodeURIComponent(trimmed)}`)
        .then((res) => (res.ok ? res.json() : []))
        .then((hits: GrampsHit[]) => {
          setLinkHits(
            Array.isArray(hits)
              ? hits.filter((hit) => hit.badges !== "immich" && hit.grampsHandle)
              : [],
          );
        })
        .catch(() => setLinkHits([]));
    }, 200);
    return () => window.clearTimeout(timer);
  }, [linkOpen, linkQuery]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
      notifyGrampsLinksChanged();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gramps request failed");
    } finally {
      setBusy(false);
    }
  };

  const linkTo = (grampsHandle: string) =>
    run(async () => {
      const res = await fetch("/api/gramps/people/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: person.id, grampsHandle }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      setLinkOpen(false);
      setNudge(null);
    });

  const createInGramps = () =>
    run(async () => {
      const res = await fetch("/api/gramps/people/from-immich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: person.id }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
    });

  const unlink = () =>
    run(async () => {
      const res = await fetch("/api/gramps/links/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: person.id }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
    });

  const addPhotos = (assetIds: string[]) =>
    run(async () => {
      const res = await fetch("/api/gramps/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: person.id, assetIds }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
    });

  const removePhoto = (assetId: string) =>
    run(async () => {
      const res = await fetch("/api/gramps/media/detach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: person.id, assetId }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
    });

  const attached = new Set(status?.attachedAssetIds ?? []);
  const personPhotos = photos;
  const missing = personPhotos.filter((photo) => !attached.has(photo.id));
  const attachedHere = personPhotos.filter((photo) => attached.has(photo.id));
  const otherMedia = Math.max(
    0,
    (status?.grampsMediaCount ?? 0) - (status?.attachedAssetIds.length ?? 0),
  );
  const grampsName = status?.grampsName || "Unnamed";

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-md border border-border bg-card p-3">
        <StatusRow
          icon={<TreePine className="size-3.5" aria-hidden />}
          label="Person"
          value={
            status == null
              ? "Checking…"
              : status.linked
                ? `Linked to ${grampsName}${status.grampsId ? ` · ${status.grampsId}` : ""}`
                : "Not linked"
          }
          tone={status == null ? "pending" : status.linked ? "complete" : "incomplete"}
        />
        <StatusRow
          icon={<Camera className="size-3.5" aria-hidden />}
          label="Media"
          value={
            status == null
              ? "Checking…"
              : !status.linked
                ? "No photos in Gramps until this person is linked"
                : mediaSummary(attachedHere.length, personPhotos.length, otherMedia, photoTotal)
          }
          tone={
            status == null
              ? "pending"
              : status.linked && missing.length === 0 && personPhotos.length > 0
                ? "complete"
                : "incomplete"
          }
        />
      </div>

      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {status?.linked === false && nudge?.grampsHandle ? (
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-md border border-border px-2 py-1.5 text-left text-xs hover:bg-muted"
          disabled={busy}
          onClick={() => void linkTo(nudge.grampsHandle!)}
        >
          <Link2 className="size-3.5 shrink-0" aria-hidden />
          <span>
            A Gramps person named {nudge.displayName}
            {nudge.grampsId ? ` (${nudge.grampsId})` : ""} already exists. Link that record.
          </span>
        </button>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {status?.linked ? (
          <>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={busy || missing.length === 0}
              onClick={() =>
                setPending({
                  kind: "add-all",
                  assetIds: missing.map((photo) => photo.id),
                })
              }
            >
              <ImagePlus aria-hidden />
              Add photos
            </Button>
            <Button
              type="button"
              size="xs"
              variant="destructive"
              disabled={busy}
              onClick={() => setPending({ kind: "unlink" })}
            >
              <Link2Off aria-hidden />
              Unlink
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={busy || status == null}
              aria-expanded={linkOpen}
              onClick={() =>
                setLinkOpen((open) => {
                  const next = !open;
                  if (next) setLinkQuery(person.name.trim());
                  return next;
                })
              }
            >
              <Link2 aria-hidden />
              Link
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={busy || status == null || !canCreateGrampsPerson(person.name)}
              title={
                canCreateGrampsPerson(person.name)
                  ? "Create a Gramps person from this Immich name"
                  : "A name containing ? is not added to Gramps"
              }
              onClick={() => void createInGramps()}
            >
              <UserPlus aria-hidden />
              Create in Gramps
            </Button>
          </>
        )}
      </div>

      {linkOpen && status?.linked === false ? (
        <div className="space-y-1">
          <input
            value={linkQuery}
            onChange={(event) => setLinkQuery(event.target.value)}
            placeholder="Search Gramps people"
            className="w-full rounded-sm border border-input bg-background px-2 py-1 text-xs"
          />
          <ul className="max-h-36 overflow-y-auto text-xs">
            {linkHits.map((hit) => {
              const selectable = hit.badges !== "both";
              return (
                <li key={`${hit.grampsHandle}-${hit.badges}`}>
                  <button
                    type="button"
                    disabled={!selectable || busy || !hit.grampsHandle}
                    className="flex w-full items-center gap-2 px-1 py-1 text-left disabled:opacity-50"
                    onClick={() => hit.grampsHandle && void linkTo(hit.grampsHandle)}
                  >
                    <span className="min-w-0 flex-1 truncate">{hit.displayName}</span>
                    {hit.grampsId ? (
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {hit.grampsId}
                      </span>
                    ) : null}
                    {hit.badges !== "gramps" ? (
                      <Camera className="size-3" aria-label="Immich" />
                    ) : null}
                    <TreePine className="size-3" aria-label="Gramps" />
                    {hit.badges === "unlinked-pair" ? (
                      <Link2Off className="size-3" aria-label="Not linked" />
                    ) : null}
                    {hit.badges === "both" ? (
                      <span className="text-[10px] uppercase text-muted-foreground">Linked</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {status?.linked ? (
        <ul className="space-y-1">
          {personPhotos.map((photo) => {
            const inGramps = attached.has(photo.id);
            return (
              <li
                key={photo.id}
                className="flex items-center gap-2 rounded-sm border border-border/70 px-1.5 py-1"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetThumbnailPath(photo.id, "thumbnail")}
                  alt=""
                  className="size-10 shrink-0 rounded-sm object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs">{photo.originalFileName || "Photo"}</p>
                  <p
                    className={cn(
                      "flex items-center gap-1 text-[10px]",
                      inGramps ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {inGramps ? (
                      <Check className="size-3" aria-hidden />
                    ) : (
                      <Link2Off className="size-3" aria-hidden />
                    )}
                    {inGramps ? "In Gramps" : "Not in Gramps"}
                  </p>
                </div>
                {inGramps ? (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Remove ${photo.originalFileName || "photo"} from Gramps`}
                    onClick={() =>
                      setPending({
                        kind: "remove",
                        assetId: photo.id,
                        fileName: photo.originalFileName || "this photo",
                      })
                    }
                  >
                    <ImageMinus aria-hidden />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Add ${photo.originalFileName || "photo"} to Gramps`}
                    onClick={() => void addPhotos([photo.id])}
                  >
                    <ImagePlus aria-hidden />
                  </Button>
                )}
              </li>
            );
          })}
          {personPhotos.length === 0 ? (
            <li className="text-xs text-muted-foreground">
              No shared-album photos for this person.
            </li>
          ) : null}
        </ul>
      ) : null}

      <ConfirmDialog
        open={pending != null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.kind === "unlink"
            ? "Unlink from Gramps"
            : pending?.kind === "add-all"
              ? "Add photos to Gramps"
              : "Remove photo from Gramps"
        }
        description={
          pending?.kind === "unlink"
            ? `Unlink ${personDisplayName(person, "this person")} from ${grampsName}. Immich photos attached by curator are removed from that Gramps person. Neither person is deleted, and letters or other Gramps media stay.`
            : pending?.kind === "add-all"
              ? `Add ${pending.assetIds.length} photo${pending.assetIds.length === 1 ? "" : "s"} to ${grampsName}. The files stay in Immich. Gramps stores a path reference.`
              : pending?.kind === "remove"
                ? `Remove ${pending.fileName} from ${grampsName}. The Immich photo stays, and the person link stays.`
                : ""
        }
        confirmLabel={
          pending?.kind === "unlink" ? "Unlink" : pending?.kind === "remove" ? "Remove" : "Add"
        }
        confirmVariant={pending?.kind === "add-all" ? "default" : "destructive"}
        loading={busy}
        onConfirm={() => {
          const action = pending;
          setPending(null);
          if (!action) return;
          if (action.kind === "unlink") void unlink();
          if (action.kind === "add-all") void addPhotos(action.assetIds);
          if (action.kind === "remove") void removePhoto(action.assetId);
        }}
      />
    </div>
  );
}

function mediaSummary(
  attachedCount: number,
  shown: number,
  otherMedia: number,
  total: number | null,
): string {
  const photoLabel =
    shown === 0
      ? "No shared-album photos"
      : attachedCount === shown
        ? `All ${shown} photo${shown === 1 ? "" : "s"} in Gramps`
        : `${attachedCount} of ${shown} photo${shown === 1 ? "" : "s"} in Gramps`;
  const more =
    total != null && total > shown ? ` Showing ${shown} of ${total}.` : "";
  const other =
    otherMedia > 0
      ? ` ${otherMedia} other item${otherMedia === 1 ? "" : "s"} on the Gramps person.`
      : "";
  return `${photoLabel}.${more}${other}`;
}

function StatusRow({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: "pending" | "complete" | "incomplete";
}) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-foreground">{value}</p>
      </div>
      {tone === "complete" ? (
        <Check className="mt-0.5 size-3.5 text-foreground" aria-label="Complete" />
      ) : tone === "incomplete" ? (
        <Link2Off className="mt-0.5 size-3.5 text-muted-foreground" aria-label="Incomplete" />
      ) : null}
    </div>
  );
}
