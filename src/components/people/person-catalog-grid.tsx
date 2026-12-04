"use client";

import { useEffect, useState } from "react";
import { Plus, TreePine } from "lucide-react";
import { cn } from "@/lib/utils";
import { GRAMPS_LINKS_CHANGED, notifyGrampsLinksChanged } from "@/lib/gramps/link-changed";
import { personThumbnailPath } from "@/lib/immich/person-thumbnail-path";
import { PersonIdentityEditor } from "@/components/people/person-identity-editor";
import type { ImmichPerson } from "@/lib/immich/types";
import { personDisplayName } from "@/lib/people/anonymous-person-label";
import { canCreateGrampsPerson } from "@/lib/people/gramps-person-from-name";

type PersonCatalogGridProps = {
  people: ImmichPerson[];
  cataloguePeople?: ImmichPerson[];
  selectedId: string | null;
  onSelect: (personId: string) => void;
  onPersonUpdated: (person: ImmichPerson) => void;
  onPersonMerged?: (removedPersonId: string, survivor: ImmichPerson) => void;
  emptyMessage?: string;
  /** Shared-scope photo counts per person (from server people index). */
  assetCountByPerson?: Record<string, number>;
};

function SharedPhotoCountBadge({ count }: { count: number }) {
  if (count < 2) return null;
  return (
    <span
      className="absolute right-0.5 top-0.5 z-10 min-w-[1.25rem] rounded-sm bg-primary px-1 py-px text-center text-[10px] font-semibold leading-tight text-primary-foreground shadow"
      title={`${count} photos in shared albums`}
    >
      {count}
    </span>
  );
}

function PersonCatalogTile({
  person,
  selected,
  onSelect,
  onPersonUpdated,
  onPersonMerged,
  cataloguePeople,
  sharedPhotoCount,
  grampsLinked,
}: {
  person: ImmichPerson;
  selected: boolean;
  onSelect: () => void;
  onPersonUpdated: (person: ImmichPerson) => void;
  onPersonMerged?: (removedPersonId: string, survivor: ImmichPerson) => void;
  cataloguePeople: ImmichPerson[];
  sharedPhotoCount?: number;
  grampsLinked: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const label = personDisplayName(person, "Person");
  const canAdd = !grampsLinked && canCreateGrampsPerson(person.name);

  const addToGramps = async () => {
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch("/api/gramps/people/from-immich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immichPersonId: person.id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null;
        setAddError(data?.message ?? "Could not add this person to Gramps");
        return;
      }
      notifyGrampsLinksChanged();
    } catch {
      setAddError("Could not add this person to Gramps");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      id={`person-catalog-${person.id}`}
      role="listitem"
      className={cn(
        "flex flex-col overflow-visible rounded-md border border-border bg-card scroll-mt-3",
        selected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
      )}
    >
      <div className="relative aspect-square w-full">
        <button
          type="button"
          onClick={onSelect}
          className="size-full overflow-hidden bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={personThumbnailPath(person.id)}
            alt={label}
            loading="lazy"
            className="size-full object-cover"
          />
          {sharedPhotoCount != null ? (
            <SharedPhotoCountBadge count={sharedPhotoCount} />
          ) : null}
        </button>
        {grampsLinked ? (
          <span
            className="pointer-events-none absolute left-0.5 top-0.5 z-10 flex size-5 items-center justify-center rounded-sm bg-background/90 text-foreground shadow"
            title="Linked to Gramps"
          >
            <TreePine className="size-3" aria-hidden />
            <span className="sr-only">Linked to Gramps</span>
          </span>
        ) : canAdd ? (
          <button
            type="button"
            className="absolute left-0.5 top-0.5 z-10 flex h-5 items-center gap-px rounded-sm bg-background/90 px-0.5 text-foreground shadow hover:bg-background disabled:opacity-50"
            title="Add this person to Gramps"
            aria-label={`Add ${label} to Gramps`}
            disabled={adding}
            onClick={() => void addToGramps()}
          >
            <TreePine className="size-3" aria-hidden />
            <Plus className="size-2.5" aria-hidden />
          </button>
        ) : null}
      </div>
      <div className="p-2" onClick={(e) => e.stopPropagation()}>
        <PersonIdentityEditor
          person={person}
          variant="catalog"
          showFaceThumb={false}
          cataloguePeople={cataloguePeople}
          onPersonUpdated={onPersonUpdated}
          onPersonMerged={onPersonMerged}
        />
        {addError ? (
          <p className="mt-1 text-xs text-destructive">{addError}</p>
        ) : null}
      </div>
    </div>
  );
}

export function PersonCatalogGrid({
  people,
  cataloguePeople,
  selectedId,
  onSelect,
  onPersonUpdated,
  onPersonMerged,
  emptyMessage = "No people found on assets in albums shared with the operator. Share an album from Albums first.",
  assetCountByPerson = {},
}: PersonCatalogGridProps) {
  const [linkedIds, setLinkedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/gramps/links/ids")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { personIds?: string[] } | null) => {
          if (!cancelled) setLinkedIds(new Set(data?.personIds ?? []));
        })
        .catch(() => {
          if (!cancelled) setLinkedIds(new Set());
        });
    };
    load();
    window.addEventListener(GRAMPS_LINKS_CHANGED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(GRAMPS_LINKS_CHANGED, load);
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const el = document.getElementById(`person-catalog-${selectedId}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [selectedId]);

  if (people.length === 0) {
    return (
      <p className="p-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div
      className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 p-3"
      role="list"
    >
      {people.map((person) => (
        <PersonCatalogTile
          key={person.id}
          person={person}
          selected={person.id === selectedId}
          onSelect={() => onSelect(person.id)}
          onPersonUpdated={onPersonUpdated}
          onPersonMerged={onPersonMerged}
          cataloguePeople={cataloguePeople ?? people}
          sharedPhotoCount={assetCountByPerson[person.id]}
          grampsLinked={linkedIds.has(person.id)}
        />
      ))}
    </div>
  );
}
