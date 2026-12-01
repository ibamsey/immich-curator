import { ReviewerShell } from "@/components/reviewer/reviewer-shell";

export function ReviewerFallback() {
  return (
    <ReviewerShell connectionOk={false}>
      <p className="p-6 text-sm text-muted-foreground">Loading photos…</p>
    </ReviewerShell>
  );
}
