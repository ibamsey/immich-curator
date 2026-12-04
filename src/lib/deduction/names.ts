import "server-only";
import { matchParsedNames, type NameMatch } from "@/lib/people/match-person-name";
import { parsePersonName, type ParsedPersonName } from "@/lib/people/parse-person-name";
import type { FoundPerson } from "@/lib/people/find-people";
import { deductionContext } from "@/lib/deduction/context";
import { aliveInWindow } from "@/lib/deduction/tree-logic";
import type { DeductionSnapshot, IndexedTreePerson } from "@/lib/deduction/types";

export type ResolveNameHit = {
  immichPersonId: string | null;
  grampsId: string | null;
  handle: string | null;
  displayName: string;
  parsed?: ParsedPersonName;
  grade: NameMatch["grade"];
  via: string;
  inCircle: boolean;
  othersWithSameMatch: number;
};

export async function resolveName(input: {
  name: string;
  window?: { from: number; to: number };
  sex?: "M" | "F";
  circleOf?: string[];
  places?: string[];
  limit?: number;
  refresh?: boolean;
}): Promise<{
  parsed: ParsedPersonName;
  kind: "name" | "kinship" | "title" | "single-word";
  candidates: ResolveNameHit[];
  notRecordedIsPossible: true;
  indexedAt: string;
}> {
  const ctx = await deductionContext({ refresh: input.refresh });
  const parsed = parsePersonName(input.name, ctx.scope?.brief.names);
  const kind = parsed.title
    ? "title"
    : parsed.issues.includes("single word")
      ? "single-word"
      : "name";
  const circle = new Set(expandCircle(ctx.snapshot, input.circleOf ?? []));
  const hits: ResolveNameHit[] = [];

  for (const person of ctx.snapshot.immichPeople.values()) {
    if (!person.named) continue;
    const match = matchParsedNames(parsed, {
      given: person.parsed.given.length
        ? [
            ...person.parsed.given,
            ...person.parsed.middle,
            ...person.parsed.uncertain.wildcards,
          ]
        : person.parsed.alternates,
      surname: person.parsed.surname,
      birthSurname: person.parsed.birthSurname,
      nicknames: person.parsed.nicknames,
    });
    if (!match) continue;
    const tree = person.treeHandle ? ctx.snapshot.treePeople.get(person.treeHandle) : null;
    hits.push({
      immichPersonId: person.id,
      grampsId: tree?.grampsId ?? person.treeGrampsId,
      handle: person.treeHandle,
      displayName: person.name,
      parsed: person.parsed,
      grade: match.grade,
      via: match.via,
      inCircle: person.treeHandle ? circle.has(person.treeHandle) : false,
      othersWithSameMatch: 0,
    });
  }

  for (const person of ctx.snapshot.treePeople.values()) {
    if (input.sex && person.sex !== "U" && person.sex !== input.sex) continue;
    if (input.window) {
      const life = aliveInWindow(
        person.birthYear,
        person.deathYear,
        input.window.from,
        input.window.to,
      );
      if (!life.pass) continue;
    }
    if (input.places?.length) {
      const needles = input.places.map((place) => place.toLowerCase());
      const ok = person.placeNames.some((place) =>
        needles.some((needle) => place.toLowerCase().includes(needle)),
      );
      if (!ok) continue;
    }
    const married = marriedSurnames(ctx.snapshot, person);
    const match = matchParsedNames(parsed, {
      given: person.given,
      surname: person.surname,
      marriedSurnames: [...married, ...person.otherSurnames],
    });
    if (!match) continue;
    const already = hits.find((hit) => hit.handle === person.handle);
    if (already) {
      already.grampsId = person.grampsId;
      already.handle = person.handle;
      already.displayName = person.displayName;
      already.grade = match.grade;
      already.via = `${already.via}; tree: ${match.via}`;
      continue;
    }
    hits.push({
      immichPersonId: ctx.snapshot.linksByHandle.get(person.handle) ?? null,
      grampsId: person.grampsId,
      handle: person.handle,
      displayName: person.displayName,
      grade: match.grade,
      via: match.via,
      inCircle: circle.has(person.handle),
      othersWithSameMatch: 0,
    });
  }

  const groups = new Map<string, number>();
  for (const hit of hits) {
    const key = `${hit.grade}:${hit.via}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  for (const hit of hits) {
    hit.othersWithSameMatch = Math.max(0, (groups.get(`${hit.grade}:${hit.via}`) ?? 1) - 1);
  }

  const rank: Record<string, number> = {
    exact: 5,
    form: 4,
    spelling: 3,
    pattern: 2,
    partial: 1,
  };
  hits.sort((a, b) => (rank[b.grade] ?? 0) - (rank[a.grade] ?? 0));
  const limit = Math.min(input.limit ?? 20, 100);
  return {
    parsed,
    kind,
    candidates: hits.slice(0, limit),
    notRecordedIsPossible: true,
    indexedAt: ctx.snapshot.indexedAt,
  };
}

export async function findPeopleByParsedName(name: string): Promise<FoundPerson[]> {
  const resolved = await resolveName({ name, limit: 40 });
  const people: FoundPerson[] = [];
  const seen = new Set<string>();
  for (const hit of resolved.candidates) {
    const key = `${hit.immichPersonId ?? ""}:${hit.handle ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const link =
      hit.immichPersonId && hit.handle
        ? "linked"
        : hit.immichPersonId
          ? "immich-only"
          : "gramps-only";
    people.push({
      displayName: hit.displayName,
      link: link === "linked" ? "linked" : link,
      immich: hit.immichPersonId
        ? { id: hit.immichPersonId, name: hit.displayName, parsed: hit.parsed }
        : null,
      gramps: hit.handle
        ? { handle: hit.handle, id: hit.grampsId, name: hit.displayName }
        : null,
    });
  }
  return people;
}

function marriedSurnames(snapshot: DeductionSnapshot, person: IndexedTreePerson): string[] {
  const surnames: string[] = [];
  for (const familyHandle of person.familyHandles) {
    const family = snapshot.families.get(familyHandle);
    if (!family) continue;
    const spouseHandle =
      family.fatherHandle === person.handle ? family.motherHandle : family.fatherHandle;
    if (!spouseHandle) continue;
    const spouse = snapshot.treePeople.get(spouseHandle);
    if (spouse?.surname) surnames.push(spouse.surname);
  }
  return surnames;
}

function expandCircle(snapshot: DeductionSnapshot, ids: string[]): string[] {
  const handles: string[] = [];
  for (const id of ids) {
    if (snapshot.treePeople.has(id)) handles.push(id);
    const byGramps = snapshot.treeByGrampsId.get(id);
    if (byGramps) handles.push(byGramps);
    const person = snapshot.immichPeople.get(id);
    if (person?.treeHandle) handles.push(person.treeHandle);
  }
  return handles;
}
