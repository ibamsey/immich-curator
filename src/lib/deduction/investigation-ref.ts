/** Unambiguous alphabet: no 0/O/1/I. */
export const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomInvestigationRef(random: () => number = Math.random): string {
  let out = "";
  for (let i = 0; i < 4; i += 1) {
    out += REF_ALPHABET[Math.floor(random() * REF_ALPHABET.length)];
  }
  return out;
}

export function isInvestigationRef(value: string): boolean {
  return value.length === 4 && [...value].every((char) => REF_ALPHABET.includes(char));
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isScopeUuid(value: string): boolean {
  return UUID_RE.test(value);
}
