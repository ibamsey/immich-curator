/**
 * Parse an Immich display name (or a name in a caption) by the catalogue convention.
 * @see docs/designs/deduction/DES-009-names-and-transcription-conventions.md
 */

export type NameConventionOptions = {
  /** How to read a bracket with neither nee, formerly, nor aka. Default: flag only. */
  bareBracket?: "nickname" | "birth" | "maiden" | "uncertain" | "flag";
  /** How to read a trailing ?. Default: identity in doubt. */
  trailingQuestionMark?: "identity" | "spelling" | "flag";
};

export type UnknownNamePart = "given" | "middle" | "surname";

export type ParsedPersonName = {
  raw: string;
  title: string | null;
  given: string[];
  middle: string[];
  surname: string | null;
  suffix: string | null;
  birthSurname: string | null;
  formerSurname: string | null;
  nicknames: string[];
  /** aka that is a description, not a name. */
  role: string | null;
  alternates: string[];
  unknownParts: UnknownNamePart[];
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

const TITLES_WITH_PERIOD = new Set([
  "mr",
  "mrs",
  "ms",
  "dr",
  "rev",
  "col",
  "capt",
  "lt",
  "sgt",
]);

const SUFFIX_CANONICAL: Record<string, string> = {
  jr: "Jr.",
  "jr.": "Jr.",
  sr: "Sr.",
  "sr.": "Sr.",
  ii: "II",
  iii: "III",
  iv: "IV",
  v: "V",
};

const COMPOUND_INITIALS = /^[A-Za-z](?:\.[A-Za-z])+\.?$/;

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
  const bareBracket =
    options.bareBracket === "maiden" ? "birth" : (options.bareBracket ?? "flag");
  const trailingQuestionMark = options.trailingQuestionMark ?? "identity";
  const issues: string[] = [];
  const nicknames: string[] = [];
  const alternates: string[] = [];
  const uncertainParts: string[] = [];
  const wildcards: string[] = [];
  let birthSurname: string | null = null;
  let formerSurname: string | null = null;
  let role: string | null = null;
  let wholeName = false;
  let birthSurnameCount = 0;
  let formerSurnameCount = 0;

  let text = raw.trim().replace(/\s+/g, " ");
  if (/\[[^\]]+\]/.test(text) && !/^\[\?\]/.test(text)) {
    issues.push("square brackets");
  }
  text = text.replace(/\[\?\]/g, "?");
  if (/\s{2,}|\(\s|\s\)/.test(raw)) issues.push("irregular spacing");

  text = flipCommaSurnameFirst(text, issues);

  const unknownTokenCount = (text.match(/\?\?\?/g) ?? []).length;
  if (unknownTokenCount > 1) issues.push("multiple unknown");
  if (/^\?\?\?(?:\s|$)/.test(text.trim()) && unknownTokenCount === 1) {
    const rest = text.trim().replace(/^\?\?\?\s*/, "").trim();
    if (!rest || rest === "???") issues.push("empty unknown name");
  }

  if (/\s\?$/.test(text)) {
    wholeName = trailingQuestionMark !== "spelling";
    if (trailingQuestionMark === "spelling") uncertainParts.push("spelling");
    if (trailingQuestionMark === "flag") issues.push("trailing question mark");
    text = text.replace(/\s\?$/, "").trim();
  }

  const bracketRe = /\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  let cleaned = text;
  const extraClosing =
    (text.match(/\)/g) ?? []).length - (text.match(/\(/g) ?? []).length;
  if (extraClosing > 0) issues.push("stray bracket");

  while ((match = bracketRe.exec(text)) !== null) {
    const innerRaw = match[1] ?? "";
    const inner = innerRaw.trim();
    if (!inner) issues.push("empty marker");
    if (inner !== innerRaw) issues.push("irregular spacing");
    cleaned = cleaned.replace(match[0], " ");
    const nee = inner.match(/^n[eé]e\s+(.+)$/i);
    const formerly = inner.match(/^formerly\s+(.+)$/i);
    const aka = inner.match(/^(?:a(?:\.?\s*k\.?\s*a|\.\.ka)\.?)\s+(.+)$/i);
    if (nee) {
      const value = nee[1]!.trim();
      if (/\s/.test(value)) issues.push("marker not surname");
      else {
        birthSurnameCount += 1;
        if (birthSurnameCount > 1) issues.push("duplicate birth surname");
        birthSurname = value;
      }
    } else if (formerly) {
      const value = formerly[1]!.trim();
      if (/\s/.test(value)) issues.push("marker not surname");
      else {
        formerSurnameCount += 1;
        if (formerSurnameCount > 1) issues.push("duplicate former surname");
        formerSurname = value;
      }
    } else if (aka) {
      const value = aka[1]!.trim();
      if (isRoleWord(value)) {
        role = value;
        issues.push("role nickname");
      } else if (!/^[A-Za-z]/.test(value)) {
        role = value;
        issues.push("role nickname");
      } else nicknames.push(value);
    } else if (inner) {
      if (bareBracket === "nickname") nicknames.push(inner);
      else if (bareBracket === "birth" && !birthSurname) birthSurname = inner;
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
  const middle: string[] = [];
  let surname: string | null = null;
  let suffix: string | null = null;
  const unknownParts: UnknownNamePart[] = [];

  const rest: string[] = [];
  for (const token of tokens) {
    const stripped = token.replace(/[.,]+$/g, "");
    if (TITLES.has(stripped.toLowerCase()) && rest.length === 0 && !title) {
      title = stripped.replace(/\.$/, "");
      continue;
    }
    rest.push(token);
  }

  if (rest.length > 1) {
    const last = rest[rest.length - 1]!;
    const suffixKey = last.replace(/\.$/, "").toLowerCase();
    if (last !== "???" && SUFFIX_CANONICAL[suffixKey]) {
      suffix = SUFFIX_CANONICAL[suffixKey] ?? last;
      rest.pop();
    }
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
      given.push(...expandInitialsOnly([only], stripMarks));
    } else if (isInitialsToken(only)) {
      given.push(...expandInitialsToken(only));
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

    const unknownIdx = head.indexOf("???");
    if (unknownIdx === 0) {
      unknownParts.push("given");
      for (const token of head.slice(1)) pushMiddleToken(token, middle, wildcards);
    } else if (unknownIdx > 0) {
      unknownParts.push("middle");
      assignPersonalTokens(head.slice(0, unknownIdx), given, middle, wildcards);
      assignPersonalTokens(head.slice(unknownIdx + 1), given, middle, wildcards);
    } else {
      assignPersonalTokens(head, given, middle, wildcards);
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
    middle,
    surname,
    suffix,
    birthSurname,
    formerSurname,
    nicknames,
    role,
    unknownParts,
    wholeName,
    wildcards,
  });

  return {
    raw,
    title,
    given,
    middle,
    surname,
    suffix,
    birthSurname,
    formerSurname,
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

function flipCommaSurnameFirst(text: string, issues: string[]): string {
  const match = text.match(/^([^,]+),\s*(.+)$/);
  if (!match) return text;
  const before = match[1]!.trim();
  const after = match[2]!.trim();
  if (before.includes(" ") || /\(/.test(before)) {
    issues.push("invalid comma order");
    return text;
  }
  return `${after} ${before}`;
}

function assignPersonalTokens(
  tokens: string[],
  given: string[],
  middle: string[],
  wildcards: string[],
): void {
  if (tokens.length === 0) return;
  if (tokens.every((token) => token === "???" || isInitialsToken(token))) {
    const initials = tokens.filter((t) => t !== "???");
    const expanded = initials.flatMap((t) => expandInitialsToken(t));
    if (given.length === 0) given.push(...expanded);
    else middle.push(...expanded);
    return;
  }
  if (given.length === 0) {
    const first = tokens[0]!;
    if (hasWildcard(first)) {
      wildcards.push(wildcardPattern(first));
      given.push(stripMarks(first));
    } else if (isInitialsToken(first)) given.push(...expandInitialsToken(first));
    else given.push(stripMarks(first));
    for (const token of tokens.slice(1)) pushMiddleOrGiven(token, middle, wildcards);
    return;
  }
  for (const token of tokens) pushMiddleOrGiven(token, middle, wildcards);
}

function pushMiddleToken(
  token: string,
  middle: string[],
  wildcards: string[],
): void {
  if (token === "???") return;
  if (hasWildcard(token)) {
    wildcards.push(wildcardPattern(token));
    middle.push(stripMarks(token));
    return;
  }
  if (isInitialsToken(token)) middle.push(...expandInitialsToken(token));
  else middle.push(stripMarks(token));
}

function pushMiddleOrGiven(
  token: string,
  middle: string[],
  wildcards: string[],
): void {
  if (token === "???") return;
  if (hasWildcard(token)) {
    wildcards.push(wildcardPattern(token));
    middle.push(stripMarks(token));
    return;
  }
  if (isInitialsToken(token)) middle.push(...expandInitialsToken(token));
  else middle.push(stripMarks(token));
}

function expandInitialsOnly(tokens: string[], fallback: string): string[] {
  if (tokens.length === 1 && isInitialsToken(tokens[0]!)) {
    return expandInitialsToken(tokens[0]!);
  }
  return [fallback];
}

function isInitialsToken(token: string): boolean {
  if (COMPOUND_INITIALS.test(token)) return true;
  return /^[A-Za-z]\.?$/.test(token) && token.replace(/\./g, "").length === 1;
}

function expandInitialsToken(token: string): string[] {
  if (COMPOUND_INITIALS.test(token)) {
    const letters = token.replace(/\./g, "").split("").filter(Boolean);
    return letters.map((letter) => `${letter.toUpperCase()}.`);
  }
  const letter = token.replace(/\./g, "");
  return [`${letter.charAt(0).toUpperCase()}.`];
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

function displayTokenWithWildcard(
  token: string,
  wildcards: string[],
  wildcardIdx: number,
): string {
  const pattern = wildcards[wildcardIdx];
  if (pattern && stripMarks(pattern).toLowerCase() === token.toLowerCase()) {
    return pattern;
  }
  return token;
}

function formatTitle(title: string): string {
  const key = title.replace(/\.$/, "").toLowerCase();
  const word = title.replace(/\.$/, "");
  if (TITLES_WITH_PERIOD.has(key)) return `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}.`;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function formatConventional(parts: {
  title: string | null;
  given: string[];
  middle: string[];
  surname: string | null;
  suffix: string | null;
  birthSurname: string | null;
  formerSurname: string | null;
  nicknames: string[];
  role: string | null;
  unknownParts: UnknownNamePart[];
  wholeName: boolean;
  wildcards?: string[];
}): string {
  const bits: string[] = [];
  if (parts.title) bits.push(formatTitle(parts.title));
  if (parts.unknownParts.includes("given") && parts.given.length === 0) bits.push("???");
  else {
    let wildcardIdx = 0;
    for (const token of parts.given) {
      bits.push(
        displayTokenWithWildcard(token, parts.wildcards ?? [], wildcardIdx),
      );
      if (
        parts.wildcards?.[wildcardIdx] &&
        stripMarks(parts.wildcards[wildcardIdx]!) === token
      ) {
        wildcardIdx += 1;
      }
    }
  }
  bits.push(...parts.middle);
  if (parts.unknownParts.includes("surname")) bits.push("???");
  else if (parts.surname) bits.push(parts.surname);
  if (parts.suffix) bits.push(parts.suffix);
  let name = bits.filter(Boolean).join(" ");
  if (parts.birthSurname) name += ` (nee ${parts.birthSurname})`;
  if (parts.formerSurname) name += ` (formerly ${parts.formerSurname})`;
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

/** Personal-name tokens from a parsed name, for matching. */
export function personalNameTokens(parsed: ParsedPersonName): string[] {
  const tokens = [...parsed.given, ...parsed.middle];
  if (tokens.length === 0) return parsed.alternates;
  return tokens;
}