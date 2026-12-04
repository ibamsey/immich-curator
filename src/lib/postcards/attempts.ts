export type AttemptStatus = "submitted" | "completed" | "failed" | "expired";

export type AttemptSnapshot = {
  status: AttemptStatus;
  attempt: number;
};

/** Whether this pair id should be sent again. An open batch is never resent. */
export function shouldSubmit(
  latest: AttemptSnapshot | null,
  force: boolean,
): boolean {
  if (!latest) return true;
  if (latest.status === "submitted") return false;
  if (latest.status === "failed" || latest.status === "expired") return true;
  return force;
}

/** Next attempt number for a pair id. The first submission is 1. */
export function nextAttempt(attempts: readonly number[]): number {
  if (attempts.length === 0) return 1;
  return Math.max(...attempts) + 1;
}

export function requestId(pairId: string, attempt: number): string {
  return `${pairId}-r-pass1-a${attempt}`;
}
