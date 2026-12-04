import { parsePersonName } from "@/lib/people/parse-person-name";

/** Gramps `Person.FEMALE`. Male is 1 and unknown is 2. */
const GENDER_FEMALE = 0;
const NAME_BIRTH = 2;
const NAME_MARRIED = 3;

type GrampsSurname = { _class: "Surname"; surname: string };

type GrampsName = {
  _class: "Name";
  first_name: string;
  surname_list: GrampsSurname[];
  nick?: string;
  type?: { _class: "NameType"; value: number; string: string };
};

export type GrampsPersonDraft = {
  _class: "Person";
  gender?: number;
  primary_name: GrampsName;
  alternate_names?: GrampsName[];
};

export class UncertainPersonNameError extends Error {
  constructor() {
    super("A name containing ? is not added to Gramps");
    this.name = "UncertainPersonNameError";
  }
}

function surnameList(surname: string): GrampsSurname[] {
  return surname ? [{ _class: "Surname", surname }] : [];
}

/**
 * Gramps person fields from an Immich display name.
 * `(aka …)` and `(a.k.a. …)` / `(a..ka …)` become the nickname.
 * `(nee …)` marks the person female, uses that birth surname, and stores the
 * other surname as a married name. A `?` anywhere in the name is refused.
 */
export function grampsPersonFromImmichName(name: string): GrampsPersonDraft {
  if (name.includes("?")) throw new UncertainPersonNameError();

  const parsed = parsePersonName(name);
  const first =
    [...parsed.given, ...parsed.middle].join(" ") || parsed.alternates[0] || "";
  const birthSurname = parsed.birthSurname || parsed.surname || "";
  const primary: GrampsName = {
    _class: "Name",
    first_name: first,
    surname_list: surnameList(birthSurname),
  };
  if (parsed.nicknames.length > 0) primary.nick = parsed.nicknames.join(", ");

  const draft: GrampsPersonDraft = {
    _class: "Person",
    primary_name: primary,
  };

  const alternateNames: GrampsName[] = [];

  if (parsed.birthSurname) {
    draft.gender = GENDER_FEMALE;
    primary.type = { _class: "NameType", value: NAME_BIRTH, string: "Birth Name" };
    const married = parsed.surname?.trim() ?? "";
    if (married && married.toLowerCase() !== parsed.birthSurname.toLowerCase()) {
      alternateNames.push({
        _class: "Name",
        first_name: first,
        surname_list: surnameList(married),
        type: { _class: "NameType", value: NAME_MARRIED, string: "Married Name" },
      });
    }
  }

  if (parsed.formerSurname) {
    alternateNames.push({
      _class: "Name",
      first_name: first,
      surname_list: surnameList(parsed.formerSurname),
      type: { _class: "NameType", value: NAME_MARRIED, string: "Married Name" },
    });
  }

  if (alternateNames.length > 0) draft.alternate_names = alternateNames;

  return draft;
}

export function canCreateGrampsPerson(name: string): boolean {
  try {
    grampsPersonFromImmichName(name || "Unnamed");
    return true;
  } catch {
    return false;
  }
}
