/**
 * Parse an Immich display name (or a name in a caption) by the deduction convention.
 * @see docs/designs/deduction/DES-009-names-and-transcription-conventions.md
 */

export type NameConventionOptions = {
  /** How to read a bracket with neither nee nor aka. Default: flag only. */
  bareBracket?: "nickname" | "maiden" | "uncertain" | "flag";
  /** How to read a trailing ?. Default: identity in doubt. */
  trailingQuestionMark?: "identity" | "spelling" | "flag";
};

export type ParsedPersonName = {
  raw: string;
  title: string | null;
  given: string[];
  surname: string | null;
  maidenName: string | null;
  nicknames: string[];
  /** aka that is a description, not a name. */
  role: string | null;
  alternates: string[];
  unknownParts: Array<"given" | "surname">;
  uncertain: {
    wholeName: boolean;
    parts: string[];
    wildcards: string[];
  };
  issues: string[];
  conventional: string;
};

const TITLES = new Set([
  "mr",
  "mrs",
  "miss",
  "ms",
  "dr",
  "rev",
  "col",
  "sir",
  "lady",
  "capt",
  "lt",
  "sgt",
]);

const INITIALS = /^[A-Za-z](?:\.[A-Za-z])+\.?$/;
const ROLE_WORDS = new Set([
  "lodger",
  "neighbour",
  "neighbor",
  "friend",
  "nurse",
  "maid",
  "nanny",
  "cook",
  "tenant",
  "visitor",
]);

export function parsePersonName(
  raw: string,
  options: NameConventionOptions = {},
): ParsedPersonName {
  const bareBracket = options.bareBracket ?? "flag";
  const trailingQuestionMark = options.trailingQuestionMark ?? "identity";
  const issues: string[] = [];
  const nicknames: string[] = [];
  const alternates: string[] = [];
  const uncertainParts: string[] = [];
  const wildcards: string[] = [];
  let maidenName: string | null = null;
  let role: string | null = null;
  let wholeName = false;

  let text = raw.trim().replace(/\s+/g, " ").replace(/\[\?\]/g, "?");
  if (/\s{2,}|\(\s|\s\)/.test(raw)) issues.push("irregular spacing");

  if (/\s\?$/.test(text)) {
    wholeName = trailingQuestionMark !== "spelling";
    if (trailingQuestionMark === "spelling") uncertainParts.push("spelling");
    if (trailingQuestionMark === "flag") issues.push("trailing question mark");
    text = text.replace(/\s\?$/, "").trim();
  }

  const bracketRe = /\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  let cleaned = text;
  const extraClosing = (text.match(/\)/g) ?? []).length - (text.match(/\(/g) ?? []).length;
  if (extraClosing > 0) issues.push("stray bracket");

  while ((match = bracketRe.exec(text)) !== null) {
    const innerRaw = match[1] ?? "";
    const inner = innerRaw.trim();
    if (inner !== innerRaw) issues.push("irregular spacing");
    cleaned = cleaned.replace(match[0], " ");
    const nee = inner.match(/^nee\s+(.+)$/i);
    const aka = inner.match(/^aka\s+(.+)$/i);
    if (nee) {
      maidenName = nee[1]!.trim();
    } else if (aka) {
      const value = aka[1]!.trim();
      if (isRoleWord(value) || !/^[A-Z]/.test(value)) role = value;
      else nicknames.push(value);
    } else if (inner) {
      if (bareBracket === "nickname") nicknames.push(inner);
      else if (bareBracket === "maiden" && !maidenName) maidenName = inner;
      else if (bareBracket === "uncertain") {
        alternates.push(inner);
        uncertainParts.push(inner);
      } else {
        alternates.push(inner);
        issues.push("ambiguous bracket");
      }
    }
  }

  const tokens = cleaned
    .replace(/[()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let title: string | null = null;
  const given: string[] = [];
  let surname: string | null = null;
  const unknownParts: Array<"given" | "surname"> = [];

  const rest: string[] = [];
  for (const token of tokens) {
    const stripped = token.replace(/[.,]+$/g, "");
    if (TITLES.has(stripped.toLowerCase()) && rest.length === 0 && !title) {
      title = stripped.replace(/\.$/, "");
      continue;
    }
    rest.push(token);
  }

  if (rest.length === 0) {
    if (title) unknownParts.push("given");
  } else if (rest.length === 1 && !title) {
    const only = rest[0]!;
    if (only === "???") {
      unknownParts.push("given");
      unknownParts.push("surname");
    } else if (hasWildcard(only)) {
      wildcards.push(wildcardPattern(only));
      unknownParts.push("surname");
      given.push(stripMarks(only));
    } else {
      alternates.push(stripMarks(only));
      issues.push("single word");
    }
  } else {
    const last = rest[rest.length - 1]!;
    const head = rest.slice(0, -1);
    if (last === "???") unknownParts.push("surname");
    else {
      surname = stripMarks(last);
      if (hasWildcard(last)) wildcards.push(wildcardPattern(last));
    }
    for (const token of head) {
      if (token === "???") {
        unknownParts.push("given");
        continue;
      }
      if (INITIALS.test(token)) {
        given.push(token.replace(/\.$/, ""));
        continue;
      }
      if (hasWildcard(token)) {
        wildcards.push(wildcardPattern(token));
        given.push(stripMarks(token));
        continue;
      }
      given.push(stripMarks(token));
    }
    if (given.length === 0 && title) unknownParts.push("given");
  }

  if (alternates.length === 1 && given.length === 1 && surname) {
    const alt = alternates[0]!;
    if (isLikelyNicknameOf(alt, given[0]!)) {
      nicknames.push(alt);
      alternates.splice(0, 1);
      const idx = issues.indexOf("ambiguous bracket");
      if (idx >= 0) issues.splice(idx, 1);
    }
  }

  const conventional = formatConventional({
    title,
    given,
    surname,
    maidenName,
    nicknames,
    role,
    unknownParts,
    wholeName,
  });

  return {
    raw,
    title,
    given,
    surname,
    maidenName,
    nicknames,
    role,
    alternates,
    unknownParts: [...new Set(unknownParts)],
    uncertain: {
      wholeName,
      parts: uncertainParts,
      wildcards,
    },
    issues: [...new Set(issues)],
    conventional,
  };
}

function stripMarks(token: string): string {
  return token.replace(/\?/g, "");
}

function hasWildcard(token: string): boolean {
  return /\?/.test(token) && token !== "???" && !/^\?$/.test(token);
}

function wildcardPattern(token: string): string {
  return token.replace(/\?+$/g, (marks) => (marks.length >= 3 ? "" : marks));
}

function isRoleWord(value: string): boolean {
  return ROLE_WORDS.has(value.trim().toLowerCase());
}

function isLikelyNicknameOf(alt: string, given: string): boolean {
  const a = alt.toLowerCase();
  const g = given.toLowerCase();
  if (a === g) return true;
  if (g.startsWith(a) && a.length >= 3) return true;
  const forms = SHORT_FORMS[a];
  return Boolean(forms?.some((form) => form.toLowerCase() === g));
}

function formatConventional(parts: {
  title: string | null;
  given: string[];
  surname: string | null;
  maidenName: string | null;
  nicknames: string[];
  role: string | null;
  unknownParts: Array<"given" | "surname">;
  wholeName: boolean;
}): string {
  const bits: string[] = [];
  if (parts.title) bits.push(parts.title.includes(".") ? parts.title : `${parts.title}.`);
  if (parts.unknownParts.includes("given") && parts.given.length === 0) bits.push("???");
  else bits.push(...parts.given);
  if (parts.unknownParts.includes("surname")) bits.push("???");
  else if (parts.surname) bits.push(parts.surname);
  let name = bits.filter(Boolean).join(" ");
  if (parts.maidenName) name += ` (nee ${parts.maidenName})`;
  for (const nick of parts.nicknames) name += ` (aka ${nick})`;
  if (parts.role) name += ` (aka ${parts.role})`;
  if (parts.wholeName) name += " ?";
  return name.trim();
}

/** Short form -> full given names. Lower-case keys. */
export const SHORT_FORMS: Record<string, string[]> = {
  ned: ["Edward", "Edmund", "Edwin"],
  ted: ["Edward", "Theodore"],
  ed: ["Edward", "Edmund", "Edwin", "Edgar"],
  eddie: ["Edward", "Edmund", "Edwin"],
  bill: ["William"],
  will: ["William"],
  willie: ["William"],
  billy: ["William"],
  fred: ["Frederick", "Alfred", "Fred"],
  alf: ["Alfred"],
  lil: ["Lilian", "Lillian", "Lily"],
  lily: ["Lilian", "Lillian"],
  lillian: ["Lilian"],
  lilian: ["Lillian"],
  edie: ["Edith"],
  nell: ["Ellen", "Helen", "Eleanor", "Nellie"],
  nellie: ["Ellen", "Helen", "Eleanor", "Nell"],
  neillie: ["Ellen", "Helen", "Eleanor", "Nellie"],
  polly: ["Mary"],
  molly: ["Mary"],
  poll: ["Mary"],
  daisy: ["Margaret"],
  meg: ["Margaret"],
  maggie: ["Margaret"],
  peggy: ["Margaret"],
  bess: ["Elizabeth"],
  bessie: ["Elizabeth"],
  betty: ["Elizabeth"],
  liz: ["Elizabeth"],
  lizzie: ["Elizabeth"],
  eliza: ["Elizabeth"],
  jack: ["John", "Jackson"],
  johnny: ["John"],
  joe: ["Joseph"],
  jo: ["Joseph", "Josephine", "Joan"],
  josie: ["Josephine"],
  geoff: ["Geoffrey", "Jeffrey"],
  geoffery: ["Geoffrey"],
  jeff: ["Jeffrey", "Geoffrey"],
  harry: ["Henry", "Harold", "Harrison"],
  bert: ["Albert", "Herbert", "Bertram", "Robert"],
  bob: ["Robert"],
  rob: ["Robert"],
  dick: ["Richard"],
  dickie: ["Richard"],
  rich: ["Richard"],
  tom: ["Thomas"],
  tommy: ["Thomas"],
  sam: ["Samuel", "Samantha"],
  jim: ["James"],
  jimmy: ["James"],
  jamie: ["James"],
  kate: ["Catherine", "Katherine", "Kate"],
  kathy: ["Catherine", "Katherine"],
  kit: ["Christopher", "Catherine"],
  chris: ["Christopher", "Christine", "Christina"],
  matt: ["Matthew", "Matilda"],
  tilly: ["Matilda"],
  tilda: ["Matilda"],
};

export function expandGivenName(given: string): string[] {
  const key = given.trim().toLowerCase();
  const extras = SHORT_FORMS[key] ?? [];
  return [...new Set([given, ...extras])];
}
