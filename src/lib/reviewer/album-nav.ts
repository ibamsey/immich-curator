export function adjacentAssetId(
  ids: readonly string[],
  currentId: string,
  delta: 1 | -1,
): string | null {
  const index = ids.indexOf(currentId);
  if (index < 0) return null;
  const next = index + delta;
  if (next < 0 || next >= ids.length) return null;
  return ids[next] ?? null;
}
