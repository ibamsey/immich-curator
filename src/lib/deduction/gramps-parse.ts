import type { GrampsRecord } from "@/lib/gramps/client";

export function yearFromUnknown(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === "number" && value > 1000 && value < 2100) return value;
  if (typeof value === "string") {
    const match = value.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
    return match ? Number(match[1]) : null;
  }
  if (typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if (Array.isArray(rec.dateval) && rec.dateval.length >= 3) {
      const year = rec.dateval[2];
      if (typeof year === "number" && year > 1000) return year;
    }
    if (rec.date) return yearFromUnknown(rec.date);
    if (typeof rec.year === "number") return rec.year;
    if (typeof rec.string === "string") return yearFromUnknown(rec.string);
    if (typeof rec.text === "string") return yearFromUnknown(rec.text);
  }
  return null;
}

export function eventTypeName(event: GrampsRecord): string {
  const type = event.type;
  if (typeof type === "string") return type;
  if (type && typeof type === "object" && "string" in type) {
    const value = (type as { string?: unknown }).string;
    return typeof value === "string" ? value : "";
  }
  return "";
}

export function placeName(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object") return null;
  const rec = value as Record<string, unknown>;
  for (const key of ["name", "title", "value", "place_name"]) {
    const inner = rec[key];
    if (typeof inner === "string" && inner.trim()) return inner.trim();
    if (inner && typeof inner === "object" && "value" in inner) {
      const nested = (inner as { value?: unknown }).value;
      if (typeof nested === "string" && nested.trim()) return nested.trim();
    }
  }
  return placeName(rec.place);
}

export function recordHandle(value: unknown): string | null {
  if (typeof value === "string" && value) return value;
  if (!value || typeof value !== "object") return null;
  const rec = value as { ref?: unknown; handle?: unknown };
  if (typeof rec.ref === "string") return rec.ref;
  if (typeof rec.handle === "string") return rec.handle;
  return null;
}

export function personSex(person: GrampsRecord): "M" | "F" | "U" {
  const gender = person.gender;
  if (gender === 1 || gender === "M" || gender === "Male") return "M";
  if (gender === 2 || gender === "F" || gender === "Female") return "F";
  return "U";
}

function surnamesFromName(name: unknown): string[] {
  if (!name || typeof name !== "object") return [];
  const list = (name as { surname_list?: Array<{ surname?: string }> }).surname_list;
  if (!Array.isArray(list)) return [];
  return list
    .map((entry) => entry?.surname?.trim())
    .filter((value): value is string => Boolean(value));
}

function givenFromName(name: unknown): string[] {
  if (!name || typeof name !== "object") return [];
  const first = (name as { first_name?: string }).first_name ?? "";
  return first
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function givenAndSurname(person: GrampsRecord): {
  given: string[];
  surname: string | null;
  otherSurnames: string[];
  displayName: string;
} {
  const given = givenFromName(person.primary_name);
  const primarySurnames = surnamesFromName(person.primary_name);
  const surname = primarySurnames[0] ?? null;
  const extras = new Set<string>();
  for (const extra of primarySurnames.slice(1)) extras.add(extra);
  const alternates = person.alternate_names;
  if (Array.isArray(alternates)) {
    for (const name of alternates) {
      for (const extra of surnamesFromName(name)) extras.add(extra);
    }
  }
  if (surname) extras.delete(surname);
  const displayName = [...given, surname].filter(Boolean).join(" ") || "Unnamed";
  return { given, surname, otherSurnames: [...extras], displayName };
}
