"use client";

import { cn } from "@/lib/utils";
import {
  investigationDateLabel,
  notesPreview,
} from "@/lib/deduction/investigation-form";
import type { InvestigationRecord } from "@/lib/deduction/types";

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

type InvestigationCardProps = {
  investigation: InvestigationRecord;
  selected?: boolean;
  onSelect: () => void;
};

export function InvestigationCard({
  investigation,
  selected,
  onSelect,
}: InvestigationCardProps) {
  const dateLabel = investigationDateLabel(investigation.brief);
  const families = (investigation.brief.families ?? [])
    .map((family) => family.surname)
    .filter(Boolean);
  const places = (investigation.brief.places ?? [])
    .map((place) => place.name)
    .filter(Boolean);
  const excerpt = notesPreview(investigation.brief.notes);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex min-h-52 flex-col overflow-hidden rounded-xl border border-border bg-card text-left shadow-sm outline-none transition-colors hover:border-primary/50 hover:bg-card/80 focus-visible:ring-2 focus-visible:ring-ring",
        selected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
        investigation.active && "border-primary/40",
      )}
    >
      <div
        className={cn(
          "h-1.5 w-full",
          investigation.active ? "bg-primary" : "bg-muted",
        )}
      />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-sm font-semibold leading-snug">
            {investigation.title}
            {investigation.ref ? (
              <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">
                {investigation.ref}
              </span>
            ) : null}
          </h2>
          {investigation.active ? (
            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
              Active
            </span>
          ) : null}
        </div>
        {dateLabel ? (
          <p className="text-xs font-medium text-foreground/80">{dateLabel}</p>
        ) : null}
        {families.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {families.map((surname) => (
              <span
                key={surname}
                className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                {surname}
              </span>
            ))}
          </div>
        ) : null}
        {places.length > 0 ? (
          <p className="text-xs text-muted-foreground">{places.join(" · ")}</p>
        ) : null}
        {excerpt ? (
          <p className="line-clamp-3 text-xs text-muted-foreground">{excerpt}</p>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-x-3 gap-y-0.5 pt-1 text-[11px] text-muted-foreground">
          <span>
            {countLabel(investigation.evidenceCount, "evidence", "evidence")}
          </span>
          <span>
            {countLabel(
              investigation.hypothesisCount,
              "hypothesis",
              "hypotheses",
            )}
          </span>
          <span>
            {countLabel(investigation.questionCount, "question", "questions")}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground/80">
          Updated {formatUpdated(investigation.updatedAt)}
        </p>
      </div>
    </button>
  );
}
