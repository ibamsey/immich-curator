/**
 * Classify an Immich display name for the wrench and compliance pass.
 * @see docs/designs/deduction/DES-009-names-and-transcription-conventions.md
 * @see docs/designs/DES-012-person-name-convention.md
 */

import {
  formatConventional,
  parsePersonName,
  type ParsedPersonName,
} from "@/lib/people/parse-person-name";

export type NameComplianceClass = "compliant" | "format" | "decide";

export type NameComplianceResult = {
  class: NameComplianceClass;
  message?: string;
  conventional: string | null;
  parsed: ParsedPersonName;
};

const SUFFIX_UPPER = new Set(["II", "III", "IV", "V"]);

export function classifyPersonNameCompliance(raw: string): NameComplianceResult {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  const parsed = parsePersonName(trimmed);

  const decideMessage = decideComplianceMessage(trimmed, parsed);
  if (decideMessage) {
    return { class: "decide", message: decideMessage, conventional: null, parsed };
  }

  const canonical = buildCanonicalDisplayName(parsed);
  if (normalizeForCompare(trimmed) === normalizeForCompare(canonical)) {
    return { class: "compliant", conventional: canonical, parsed };
  }
  return { class: "format", conventional: canonical, parsed };
}

function decideComplianceMessage(raw: string, parsed: ParsedPersonName): string | null {
  if (!raw.trim()) return "Name is empty.";
  if (parsed.issues.includes("single word")) {
    return 'Say which part this is: "Sarah ???" or "??? Powell".';
  }
  if (
    parsed.issues.includes("multiple unknown") ||
    parsed.issues.includes("empty unknown name")
  ) {
    return "Use one ???, in the slot that is unknown, or leave the person unnamed.";
  }
  if (parsed.issues.includes("ambiguous bracket")) {
    return 'Mark it "(aka …)", "(nee …)", or "(formerly …)".';
  }
  if (parsed.role || parsed.issues.includes("role nickname")) {
    return "A nickname is a name. Take the description out of the name.";
  }
  if (
    parsed.issues.includes("marker not surname") ||
    parsed.issues.includes("duplicate birth surname") ||
    parsed.issues.includes("duplicate former surname") ||
    parsed.issues.includes("empty marker")
  ) {
    return '"(nee …)" and "(formerly …)" hold a surname, not a full name.';
  }
  if (parsed.issues.includes("square brackets")) {
    return "Square brackets belong in a transcript, not a person name.";
  }
  if (parsed.issues.includes("invalid comma order")) {
    return "Write the given name first, then the surname.";
  }
  return null;
}

function normalizeForCompare(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function buildCanonicalDisplayName(parsed: ParsedPersonName): string {
  const wildcards = parsed.uncertain.wildcards;
  let wildcardIdx = 0;
  return formatConventional({
    title: parsed.title,
    given: parsed.given.map((token) => {
      const pattern = wildcards[wildcardIdx];
      if (pattern && stripForWildcard(pattern) === token.toLowerCase()) {
        wildcardIdx += 1;
        return pattern;
      }
      return titleCaseToken(token);
    }),
    middle: parsed.middle.map(titleCaseToken),
    surname: parsed.surname ? titleCaseToken(parsed.surname) : null,
    suffix: parsed.suffix,
    birthSurname: parsed.birthSurname ? titleCaseToken(parsed.birthSurname) : null,
    formerSurname: parsed.formerSurname
      ? titleCaseToken(parsed.formerSurname)
      : null,
    nicknames: parsed.nicknames.map((nick) =>
      nick.split(/\s+/).map(titleCaseToken).join(" "),
    ),
    role: null,
    unknownParts: parsed.unknownParts,
    wholeName: parsed.uncertain.wholeName,
    wildcards,
  });
}

function stripForWildcard(token: string): string {
  return token.replace(/\?/g, "").toLowerCase();
}

function titleCaseToken(token: string): string {
  if (token === "???") return "???";
  if (/\?/.test(token) && token !== "???") return token;
  if (SUFFIX_UPPER.has(token.toUpperCase())) return token.toUpperCase();
  if (/^[A-Z]\.$/.test(token)) return token;
  if (/[A-Z]/.test(token.slice(1)) && /[a-z]/.test(token)) return token;
  return token
    .split(/([-'])/)
    .map((segment) => {
      if (segment === "-" || segment === "'") return segment;
      if (!segment) return segment;
      return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
    })
    .join("");
}