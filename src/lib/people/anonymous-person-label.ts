/**
 * Display-only code for an Immich person whose name is still blank.
 * Immich keeps the person UUID; this string is never written back.
 */
export function anonymousPersonCode(personId: string): string {
  return `P-${personId.slice(-4)}`;
}

export function personDisplayName(
  person: { id: string; name?: string | null } | null | undefined,
  fallback = "Unnamed",
): string {
  const name = person?.name?.trim();
  if (name) return name;
  if (person?.id) return anonymousPersonCode(person.id);
  return fallback;
}
