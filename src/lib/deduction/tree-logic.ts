export function aliveInWindow(
  birthYear: number | null,
  deathYear: number | null,
  from: number,
  to: number,
): { pass: boolean; unknown: boolean } {
  if (birthYear == null && deathYear == null) return { pass: true, unknown: true };
  if (birthYear != null && birthYear > to) return { pass: false, unknown: false };
  if (deathYear != null && deathYear < from) return { pass: false, unknown: false };
  return { pass: true, unknown: birthYear == null || deathYear == null };
}

export function ageInWindow(
  birthYear: number | null,
  from: number,
  to: number,
): { min: number; max: number } | null {
  if (birthYear == null) return null;
  return { min: from - birthYear, max: to - birthYear };
}

export function ageOverlaps(
  apparent: { min: number; max: number },
  actual: { min: number; max: number },
  tolerance = 5,
): boolean {
  const lo = actual.min - tolerance;
  const hi = actual.max + tolerance;
  return apparent.min <= hi && apparent.max >= lo;
}

export function weightedCooccurrence(faceCount: number): number {
  if (faceCount <= 1) return 1;
  return 1 / (faceCount - 1);
}

export function faceCountBand(count: number): string {
  if (count <= 0) return "0";
  if (count <= 2) return "1-2";
  if (count <= 12) return "3-12";
  if (count <= 25) return "13-25";
  return "26+";
}
