import { levenshtein } from "@/lib/people/name-similarity-groups";
import {
  expandGivenName,
  personalNameTokens,
  type ParsedPersonName,
} from "@/lib/people/parse-person-name";

export type NameMatchGrade = "exact" | "form" | "spelling" | "partial" | "pattern";

export type NameCandidate = {
  given: string[];
  surname: string | null;
  birthSurname?: string | null;
  nicknames?: string[];
  /** Married surnames (usually from spouses). */
  marriedSurnames?: string[];
};

export type NameMatch = {
  grade: NameMatchGrade;
  via: string;
};

const GRADE_RANK: Record<NameMatchGrade, number> = {
  exact: 5,
  form: 4,
  spelling: 3,
  pattern: 2,
  partial: 1,
};

export function betterGrade(a: NameMatchGrade, b: NameMatchGrade): NameMatchGrade {
  return GRADE_RANK[a] >= GRADE_RANK[b] ? a : b;
}

export function matchParsedNames(
  query: ParsedPersonName,
  candidate: NameCandidate,
): NameMatch | null {
  const givenHit = bestGivenMatch(query, candidate);
  const surnameHit = bestSurnameMatch(query, candidate);

  if (query.uncertain.wildcards.length > 0 && givenHit?.kind === "pattern") {
    if (!surnameHit || surnameHit.kind === "unknown" || surnameHit.ok) {
      return {
        grade: "pattern",
        via: `given name matches ${query.uncertain.wildcards.join(", ")}`,
      };
    }
  }

  if (
    query.unknownParts.includes("given") &&
    query.unknownParts.includes("surname")
  ) {
    return null;
  }

  const givenOk =
    givenHit?.ok ??
    (query.unknownParts.includes("given") ||
      (query.given.length === 0 && query.middle.length === 0));
  const surnameOk =
    surnameHit?.ok ??
    (query.unknownParts.includes("surname") || !query.surname);

  if (query.unknownParts.includes("given") && surnameOk && surnameHit && surnameHit.kind !== "unknown") {
    return { grade: "partial", via: surnameHit.via };
  }
  if (query.unknownParts.includes("surname") && givenOk && givenHit) {
    return { grade: "partial", via: givenHit.via };
  }

  if (!givenOk || !surnameOk) return null;
  if (!givenHit && !surnameHit) return null;

  if (givenHit?.kind === "exact" && surnameHit?.kind === "exact") {
    return { grade: "exact", via: "given name and surname agree as written" };
  }
  if (givenHit?.kind === "pattern" || surnameHit?.kind === "pattern") {
    return {
      grade: "pattern",
      via: [givenHit?.via, surnameHit?.via].filter(Boolean).join("; "),
    };
  }
  if (
    givenHit?.kind === "form" ||
    surnameHit?.kind === "form" ||
    givenHit?.kind === "other-given" ||
    surnameHit?.kind === "married"
  ) {
    const via = [givenHit?.via, surnameHit?.via].filter(Boolean).join("; ");
    return { grade: "form", via };
  }
  if (givenHit?.kind === "spelling" || surnameHit?.kind === "spelling") {
    const via = [givenHit?.via, surnameHit?.via].filter(Boolean).join("; ");
    return { grade: "spelling", via };
  }
  if (givenHit?.ok && surnameHit?.ok) {
    return {
      grade: "exact",
      via: [givenHit.via, surnameHit.via].filter(Boolean).join("; "),
    };
  }
  return null;
}

type PartKind = "exact" | "form" | "other-given" | "spelling" | "pattern" | "married" | "unknown";

type PartHit = { ok: boolean; kind: PartKind; via: string };

function queryGivenTokens(query: ParsedPersonName): string[] {
  const tokens = personalNameTokens(query);
  if (tokens.length > 0) return tokens;
  return query.alternates;
}

function bestGivenMatch(
  query: ParsedPersonName,
  candidate: NameCandidate,
): PartHit | null {
  const tokens = queryGivenTokens(query);
  if (query.unknownParts.includes("given") && tokens.length === 0) {
    return { ok: true, kind: "unknown", via: "given name unknown" };
  }
  if (tokens.length === 0) {
    return { ok: true, kind: "unknown", via: "given name unknown" };
  }
  const candGiven = [
    ...candidate.given,
    ...(candidate.nicknames ?? []),
  ].filter(Boolean);
  if (candGiven.length === 0) return null;

  let best: PartHit | null = null;
  for (const pattern of query.uncertain.wildcards) {
    for (const c of candGiven) {
      if (matchesWildcard(pattern, c)) {
        return {
          ok: true,
          kind: "pattern",
          via: `${c} matches ${pattern}`,
        };
      }
    }
  }
  for (const q of tokens) {
    for (const c of candGiven) {
      const hit = compareGiven(q, c, candidate.given);
      if (hit) best = pickPart(best, hit);
    }
  }
  return best;
}

function compareGiven(query: string, candidate: string, allCandidateGiven: string[]): PartHit | null {
  if (norm(query) === norm(candidate)) {
    return { ok: true, kind: "exact", via: `given name ${candidate}` };
  }
  const queryForms = expandGivenName(query).map(norm);
  const candForms = expandGivenName(candidate).map(norm);
  if (queryForms.some((form) => candForms.includes(form) && form !== norm(query))) {
    return {
      ok: true,
      kind: "form",
      via: `${query} is a short form of ${candidate}`,
    };
  }
  if (queryForms.some((form) => candForms.includes(form))) {
    return { ok: true, kind: "form", via: `${query} matches ${candidate}` };
  }
  const qn = norm(query);
  if (allCandidateGiven.some((g) => norm(g) === qn) && norm(allCandidateGiven[0] ?? "") !== qn) {
    return {
      ok: true,
      kind: "other-given",
      via: `known by ${query}, which is among the given names`,
    };
  }
  if (closeSpelling(query, candidate)) {
    return { ok: true, kind: "spelling", via: `${query} is close to ${candidate}` };
  }
  return null;
}

function bestSurnameMatch(
  query: ParsedPersonName,
  candidate: NameCandidate,
): PartHit | null {
  if (query.unknownParts.includes("surname") || !query.surname) {
    return { ok: true, kind: "unknown", via: "surname unknown" };
  }
  const surnames: Array<{ value: string; kind: "birth" | "married" | "former" }> =
    [];
  if (candidate.surname) surnames.push({ value: candidate.surname, kind: "birth" });
  if (candidate.birthSurname) {
    surnames.push({ value: candidate.birthSurname, kind: "birth" });
  }
  for (const married of candidate.marriedSurnames ?? []) {
    surnames.push({ value: married, kind: "married" });
  }
  if (query.birthSurname) {
    surnames.push({ value: query.birthSurname, kind: "birth" });
  }
  if (query.formerSurname) {
    surnames.push({ value: query.formerSurname, kind: "former" });
  }

  let best: PartHit | null = null;
  const q = query.surname;
  for (const entry of surnames) {
    if (norm(q) === norm(entry.value)) {
      const kind =
        entry.kind === "married" || entry.kind === "former" ? "married" : "exact";
      const via =
        entry.kind === "married"
          ? `married surname ${entry.value}`
          : entry.kind === "former"
            ? `former surname ${entry.value}`
            : `surname ${entry.value}`;
      best = pickPart(best, { ok: true, kind, via });
      continue;
    }
    if (closeSpelling(q, entry.value)) {
      best = pickPart(best, {
        ok: true,
        kind: "spelling",
        via: `${q} is close to ${entry.value}`,
      });
    }
  }
  if (query.birthSurname) {
    for (const entry of surnames) {
      if (norm(query.birthSurname) === norm(entry.value)) {
        best = pickPart(best, {
          ok: true,
          kind: "married",
          via: `birth surname ${query.birthSurname}`,
        });
      }
    }
  }
  return best;
}

function pickPart(current: PartHit | null, next: PartHit): PartHit {
  if (!current) return next;
  const rank: Record<PartKind, number> = {
    exact: 6,
    form: 5,
    "other-given": 5,
    married: 5,
    spelling: 3,
    pattern: 2,
    unknown: 1,
  };
  return rank[next.kind] > rank[current.kind] ? next : current;
}

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/[.'-]/g, "");
}

function closeSpelling(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const dist = levenshtein(na, nb);
  const max = Math.max(na.length, nb.length);
  if (max <= 4) return dist <= 1;
  if (max <= 8) return dist <= 1;
  return dist <= 2;
}

function matchesWildcard(pattern: string, value: string): boolean {
  const escaped = pattern
    .toLowerCase()
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`, "i").test(value);
}
