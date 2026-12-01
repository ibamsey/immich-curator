import "server-only";
import { getCurrentUser } from "@/lib/immich/assets";
import { getPerson as getImmichPerson } from "@/lib/immich/people";
import type { ImmichPerson } from "@/lib/immich/types";
import { personDisplayName as immichPersonLabel } from "@/lib/people/anonymous-person-label";
import {
  findListedPerson,
  getPerson as getGrampsPerson,
  personDisplayName,
  searchPeople,
  type GrampsRecord,
  type GrampsSearchHit,
} from "@/lib/gramps/client";
import { getPersonLink, getPersonLinkByHandle } from "@/lib/gramps/links";
import { findPeopleByParsedName } from "@/lib/deduction/names";
import { parsePersonName } from "@/lib/people/parse-person-name";
import { z } from "zod";

const PERSON_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const findPeopleInputSchema = z.object({
  name: z
    .string()
    .min(1)
    .optional()
    .describe("Name to search for in Immich and Gramps"),
  id: z
    .string()
    .min(1)
    .optional()
    .describe("Immich person UUID, Gramps handle, or Gramps ID such as I0042"),
});

const immichSideSchema = z.object({
  id: z.string(),
  name: z.string(),
  parsed: z.unknown().optional(),
});

const grampsSideSchema = z.object({
  handle: z.string(),
  id: z.string().nullable(),
  name: z.string(),
});

export const foundPersonSchema = z.object({
  displayName: z.string(),
  link: z.enum(["linked", "unlinked-pair", "immich-only", "gramps-only"]),
  immich: immichSideSchema.nullable(),
  gramps: grampsSideSchema.nullable(),
  warning: z.string().optional(),
});

export const findPeopleResultSchema = z.object({
  people: z.array(foundPersonSchema),
});

export type FindPeopleInput = z.infer<typeof findPeopleInputSchema>;
export type FoundPerson = z.infer<typeof foundPersonSchema>;
export type FindPeopleResult = z.infer<typeof findPeopleResultSchema>;

export class FindPeopleInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FindPeopleInputError";
  }
}

export function exactGrampsHit(
  hits: GrampsSearchHit[],
  id: string,
): GrampsSearchHit | null {
  const needle = id.trim().toLowerCase();
  if (!needle) return null;
  return (
    hits.find(
      (hit) =>
        hit.handle.toLowerCase() === needle || hit.grampsId.toLowerCase() === needle,
    ) ?? null
  );
}

function httpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  const status = (error as { status: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

function isMissing(error: unknown): boolean {
  const status = httpStatus(error);
  return status === 400 || status === 404 || status === 422;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function preferredName(names: Array<string | null | undefined>): string {
  const present = names.filter((name): name is string => Boolean(name?.trim()));
  return (
    present.find((name) => name !== "Unnamed" && !/^P-[0-9a-f]{4}$/i.test(name)) ??
    present[0] ??
    "Unnamed"
  );
}

function grampsSide(person: GrampsRecord): NonNullable<FoundPerson["gramps"]> | null {
  if (!person.handle) return null;
  const grampsId = typeof person.gramps_id === "string" ? person.gramps_id : "";
  return {
    handle: person.handle,
    id: grampsId || null,
    name: personDisplayName(person),
  };
}

function immichSide(person: ImmichPerson): NonNullable<FoundPerson["immich"]> {
  const name = immichPersonLabel(person);
  return { id: person.id, name, parsed: parsePersonName(person.name ?? name) };
}

export function foundPersonFromRecords(
  immich: ImmichPerson | null,
  gramps: GrampsRecord | null,
  linked: boolean,
  warning?: string,
): FoundPerson {
  const immichView = immich ? immichSide(immich) : null;
  const grampsView = gramps ? grampsSide(gramps) : null;
  const link: FoundPerson["link"] =
    immichView && grampsView && linked
      ? "linked"
      : immichView && grampsView
        ? "unlinked-pair"
        : immichView
          ? "immich-only"
          : "gramps-only";
  const person: FoundPerson = {
    displayName: preferredName([immichView?.name, grampsView?.name]),
    link,
    immich: immichView,
    gramps: grampsView,
  };
  if (warning) person.warning = warning;
  return person;
}

async function readImmich(id: string): Promise<ImmichPerson | null> {
  if (!PERSON_UUID.test(id)) return null;
  try {
    return await getImmichPerson(id);
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

async function readGramps(id: string): Promise<GrampsRecord | null> {
  if (PERSON_UUID.test(id)) return null;
  try {
    const person = await getGrampsPerson(id);
    if (person.handle) return person;
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  const hits = await searchPeople(id).catch((error: unknown) => {
    if (isMissing(error)) return [];
    throw error;
  });
  const exact = exactGrampsHit(hits, id);
  if (exact) {
    const person = await getGrampsPerson(exact.handle);
    if (person.handle) return person;
  }
  return findListedPerson(id);
}

async function findById(id: string): Promise<FoundPerson[]> {
  const immichDirect = await readImmich(id);
  const grampsDirect = await readGramps(id);
  if (!immichDirect && !grampsDirect) return [];
  let immich = immichDirect;
  let gramps = grampsDirect;
  let linked = false;
  let warning: string | undefined;

  try {
    const owner = (await getCurrentUser()).id;
    if (immich && !gramps) {
      const link = await getPersonLink(owner, immich.id);
      if (link) {
        linked = true;
        try {
          const loaded = await getGrampsPerson(link.grampsPersonHandle);
          gramps = loaded.handle ? loaded : null;
          if (!gramps) {
            warning = `Linked Gramps person ${link.grampsPersonHandle} could not be loaded`;
          }
        } catch (error) {
          warning = `Linked Gramps person ${link.grampsPersonHandle} could not be loaded: ${errorText(error)}`;
        }
      }
    } else if (gramps?.handle && !immich) {
      const link = await getPersonLinkByHandle(gramps.handle);
      if (link && link.immichOwnerId === owner) {
        linked = true;
        try {
          immich = await getImmichPerson(link.immichPersonId);
        } catch (error) {
          if (!isMissing(error)) {
            warning = `Linked Immich person ${link.immichPersonId} could not be loaded: ${errorText(error)}`;
          } else {
            warning = `Linked Immich person ${link.immichPersonId} could not be loaded`;
          }
        }
      }
    } else if (immich && gramps?.handle) {
      const link = await getPersonLink(owner, immich.id);
      linked = link?.grampsPersonHandle === gramps.handle;
    }
  } catch (error) {
    warning = `Link lookup failed: ${errorText(error)}`;
  }

  if (!immich && !gramps) return [];
  return [foundPersonFromRecords(immich, gramps, linked, warning)];
}

function assertOneField(input: { name?: string; id?: string }): { name: string; id: string } {
  const parsed = findPeopleInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new FindPeopleInputError(
      parsed.error.issues.map((issue) => issue.message).join("; "),
    );
  }
  const name = parsed.data.name?.trim() ?? "";
  const id = parsed.data.id?.trim() ?? "";
  if (Boolean(name) === Boolean(id)) {
    throw new FindPeopleInputError("Provide a name or an id, and only one of them");
  }
  return { name, id };
}

export async function findPeople(input: {
  name?: string;
  id?: string;
}): Promise<FindPeopleResult> {
  const { name, id } = assertOneField(input);
  const people = name ? await findPeopleByParsedName(name) : await findById(id);
  return { people };
}
