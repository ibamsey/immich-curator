"use client";

import { useEffect, useState } from "react";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import { faceCropImageStyle, type FaceBoxPercent } from "@/lib/people/face-box-layout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

type Subject = {
  type: string;
  id: string;
  assetId: string | null;
  missing: boolean;
  box: FaceBoxPercent | null;
};

type EvidenceItem = {
  id: string;
  kind: string;
  statement: string;
  strength: string;
  recordedBy: string;
  recordedAt: string;
  subjects: Subject[];
};

type Findings = {
  operator: string;
  sessions: Array<{
    id: string;
    agent: string;
    intent: string | null;
    summary: string | null;
    startedAt: string;
    endedAt: string | null;
    evidenceCount: number;
    hypothesisCount: number;
    questionCount: number;
  }>;
  hypotheses: Array<{
    id: string;
    type: string;
    summary: string;
    confidence: string;
    status: string;
    proposedAt: string;
    alternatives: unknown;
    evidence: Array<{ evidenceId: string; bearing: string; statement: string | null }>;
  }>;
  evidence: EvidenceItem[];
  evidenceTotal: number;
  questions: Array<{
    id: string;
    question: string;
    forWhom: string | null;
    status: string;
    subjects: Subject[];
  }>;
};

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function subjectKey(subject: Subject): string {
  return `${subject.type}:${subject.id}`;
}

function Thumb({
  subject,
  onOpen,
}: {
  subject: Subject | undefined;
  onOpen: (assetId: string) => void;
}) {
  if (!subject?.assetId || subject.missing) {
    return (
      <div className="flex h-24 w-24 items-center justify-center rounded-md bg-muted text-[11px] text-muted-foreground">
        {subject?.missing ? "Gone" : "No image"}
      </div>
    );
  }
  const style = subject.box ? faceCropImageStyle(subject.box) : undefined;
  return (
    <button
      type="button"
      className="relative h-24 w-24 overflow-hidden rounded-md bg-muted"
      onClick={() => onOpen(subject.assetId!)}
    >
      <img
        src={assetThumbnailPath(subject.assetId, "thumbnail")}
        alt=""
        className={style ? undefined : "h-full w-full object-cover"}
        style={style}
      />
    </button>
  );
}

export function InvestigationFindingsPanel({ investigationId }: { investigationId: string }) {
  const [findings, setFindings] = useState<Findings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [openHypothesis, setOpenHypothesis] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [statement, setStatement] = useState("");
  const [kind, setKind] = useState<"annotation" | "testimony">("annotation");
  const [subject, setSubject] = useState("");
  const [saving, setSaving] = useState(false);

  async function load(all: boolean) {
    const res = await fetch(
      `/api/investigations/${investigationId}/findings${all ? "?all=1" : ""}`,
    );
    const data = (await res.json()) as Findings & { error?: string };
    if (!res.ok) throw new Error(data.error ?? "Could not load findings");
    setFindings(data);
  }

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/investigations/${investigationId}/findings${showAll ? "?all=1" : ""}`)
      .then(async (res) => {
        const data = (await res.json()) as Findings & { error?: string };
        if (!res.ok) throw new Error(data.error ?? "Could not load findings");
        if (cancelled) return;
        setFindings(data);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load findings");
      });
    return () => {
      cancelled = true;
    };
  }, [investigationId, showAll]);

  const subjectOptions = new Map<string, string>();
  for (const item of findings?.evidence ?? []) {
    for (const entry of item.subjects) {
      if (entry.type === "face" || entry.type === "asset") {
        subjectOptions.set(subjectKey(entry), `${entry.type} ${entry.id.slice(0, 8)}`);
      }
    }
  }

  async function saveNote() {
    const text = statement.trim();
    if (!text) return;
    setSaving(true);
    setError(null);
    try {
      const subjects = subject
        ? [{ type: subject.split(":")[0]!, id: subject.slice(subject.indexOf(":") + 1) }]
        : [];
      const res = await fetch(`/api/investigations/${investigationId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: text, kind, subjects }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save note");
      setStatement("");
      await load(showAll);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save note");
    } finally {
      setSaving(false);
    }
  }

  if (error && !findings) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  if (!findings) {
    return <p className="text-sm text-muted-foreground">Loading findings…</p>;
  }

  const groups = new Map<string, { subject?: Subject; items: EvidenceItem[] }>();
  for (const item of findings.evidence) {
    const primary = item.subjects.find((entry) => entry.type === "face" || entry.type === "asset");
    const key = primary ? subjectKey(primary) : "investigation";
    const group = groups.get(key) ?? { subject: primary, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Visits</h3>
        {findings.sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No agent visits yet.</p>
        ) : (
          findings.sessions.map((session, index) => (
            <details key={session.id} open={index < 3} className="rounded-lg border border-border px-3 py-2">
              <summary className="cursor-pointer text-sm">
                {when(session.startedAt)} · {session.agent}
                {session.endedAt ? "" : " · open"}
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">
                {session.summary ?? session.intent ?? "No summary."}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {session.evidenceCount} evidence · {session.hypothesisCount} hypotheses ·{" "}
                {session.questionCount} questions
              </p>
            </details>
          ))
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Hypotheses</h3>
        {findings.hypotheses.length === 0 ? (
          <p className="text-sm text-muted-foreground">None recorded.</p>
        ) : (
          findings.hypotheses.map((item) => (
            <article key={item.id} className="rounded-lg border border-border px-3 py-2">
              <button
                type="button"
                className="flex w-full items-start justify-between gap-3 text-left"
                onClick={() => setOpenHypothesis(openHypothesis === item.id ? null : item.id)}
              >
                <span className="text-sm">{item.summary}</span>
                <span className="shrink-0 text-[11px] uppercase text-muted-foreground">
                  {item.type} · {item.confidence} · {item.status}
                </span>
              </button>
              {openHypothesis === item.id ? (
                <ul className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
                  {item.evidence.map((cited) => (
                    <li key={cited.evidenceId}>
                      {cited.bearing}: {cited.statement ?? cited.evidenceId}
                    </li>
                  ))}
                  {item.evidence.length === 0 ? <li>No cited evidence.</li> : null}
                  {Array.isArray(item.alternatives)
                    ? item.alternatives.map((alt, index) => (
                        <li key={index}>
                          Alternative: {typeof alt === "string" ? alt : JSON.stringify(alt)}
                        </li>
                      ))
                    : null}
                </ul>
              ) : null}
            </article>
          ))
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Evidence</h3>
          {findings.evidenceTotal > findings.evidence.length ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAll(true)}>
              Show all {findings.evidenceTotal}
            </Button>
          ) : null}
        </div>
        {findings.evidence.length === 0 ? (
          <p className="text-sm text-muted-foreground">No evidence recorded for this investigation.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {[...groups.entries()].map(([key, group]) => (
              <div key={key} className="flex gap-3 rounded-lg border border-border p-3">
                <Thumb subject={group.subject} onOpen={setPreview} />
                <div className="flex min-w-0 flex-col gap-2">
                  {group.items.map((item) => {
                    const mine = item.recordedBy === findings.operator;
                    return (
                      <div key={item.id}>
                        <p className="text-sm">{item.statement}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.kind} · {item.strength}
                          {mine ? " · yours" : ` · ${item.recordedBy}`} · {when(item.recordedAt)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Questions</h3>
        {findings.questions.length === 0 ? (
          <p className="text-sm text-muted-foreground">None recorded.</p>
        ) : (
          findings.questions.map((item) => (
            <p key={item.id} className="text-sm">
              <span className="text-[11px] uppercase text-muted-foreground">{item.status}</span>{" "}
              {item.question}
              {item.forWhom ? ` — ${item.forWhom}` : ""}
            </p>
          ))
        )}
      </section>

      <section className="flex flex-col gap-2 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Add a note</h3>
        <textarea
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
          rows={3}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm"
          placeholder="What you remember, or a comment on a photograph"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as "annotation" | "testimony")}
            className="rounded-md border border-border bg-background px-2 py-1 text-sm"
          >
            <option value="annotation">Note on a photograph or face</option>
            <option value="testimony">Something a person remembers</option>
          </select>
          <select
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            className="rounded-md border border-border bg-background px-2 py-1 text-sm"
          >
            <option value="">Whole investigation</option>
            {[...subjectOptions.entries()].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button type="button" size="sm" disabled={saving || !statement.trim()} onClick={() => void saveNote()}>
            {saving ? "Saving…" : "Save note"}
          </Button>
        </div>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </section>

      <Dialog open={preview != null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-3xl">
          <DialogTitle className="sr-only">Photograph</DialogTitle>
          {preview ? (
            <img
              src={assetThumbnailPath(preview, "preview")}
              alt=""
              className="max-h-[70dvh] w-full object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
