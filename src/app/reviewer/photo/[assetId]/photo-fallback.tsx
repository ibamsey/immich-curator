import { ReviewerShell } from "@/components/reviewer/reviewer-shell";

export function PhotoFallback() {
  return (
    <ReviewerShell connectionOk={false}>
      <p className="p-6 text-sm text-muted-foreground">Loading photo…</p>
    </ReviewerShell>
  );
}
