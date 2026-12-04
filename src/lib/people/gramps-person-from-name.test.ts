import { describe, expect, it } from "vitest";
import { parsePersonName } from "@/lib/people/parse-person-name";
import {
  UncertainPersonNameError,
  canCreateGrampsPerson,
  grampsPersonFromImmichName,
} from "@/lib/people/gramps-person-from-name";

describe("parsePersonName aka marks", () => {
  it("reads a.k.a. and a..ka as a nickname", () => {
    expect(parsePersonName("Bill French (a.k.a. Jim)").nicknames).toEqual(["Jim"]);
    expect(parsePersonName("Bill French (a..ka Jim)").nicknames).toEqual(["Jim"]);
  });
});

describe("grampsPersonFromImmichName", () => {
  it("copies a plain name into the primary name", () => {
    const person = grampsPersonFromImmichName("Fred Bamsey");
    expect(person.gender).toBeUndefined();
    expect(person.primary_name.first_name).toBe("Fred");
    expect(person.primary_name.surname_list).toEqual([
      { _class: "Surname", surname: "Bamsey" },
    ]);
    expect(person.primary_name.nick).toBeUndefined();
    expect(person.alternate_names).toBeUndefined();
  });

  it("stores an aka nickname", () => {
    const person = grampsPersonFromImmichName("Bill French (aka Jim)");
    expect(person.primary_name.nick).toBe("Jim");
    expect(person.primary_name.first_name).toBe("Bill");
    expect(person.primary_name.surname_list[0]?.surname).toBe("French");
    expect(person.gender).toBeUndefined();
  });

  it("stores a dotted aka as a nickname", () => {
    expect(grampsPersonFromImmichName("Bill French (a.k.a. Jim)").primary_name.nick).toBe(
      "Jim",
    );
    expect(grampsPersonFromImmichName("Bill French (a..ka Nan)").primary_name.nick).toBe(
      "Nan",
    );
  });

  it("does not store a role such as aka lodger as a nickname", () => {
    const person = grampsPersonFromImmichName("Bill French (aka lodger)");
    expect(person.primary_name.nick).toBeUndefined();
    expect(person.primary_name.surname_list[0]?.surname).toBe("French");
  });

  it("uses the nee surname as the birth name and keeps the married name", () => {
    const person = grampsPersonFromImmichName("Ena Scragg ( nee French)");
    expect(person.gender).toBe(0);
    expect(person.primary_name.first_name).toBe("Ena");
    expect(person.primary_name.surname_list[0]?.surname).toBe("French");
    expect(person.primary_name.type).toEqual({
      _class: "NameType",
      value: 2,
      string: "Birth Name",
    });
    expect(person.alternate_names).toEqual([
      {
        _class: "Name",
        first_name: "Ena",
        surname_list: [{ _class: "Surname", surname: "Scragg" }],
        type: { _class: "NameType", value: 3, string: "Married Name" },
      },
    ]);
  });

  it("keeps a nickname beside a nee name", () => {
    const person = grampsPersonFromImmichName("Ena Scragg (nee French) (aka Nan)");
    expect(person.gender).toBe(0);
    expect(person.primary_name.nick).toBe("Nan");
    expect(person.primary_name.surname_list[0]?.surname).toBe("French");
    expect(person.alternate_names?.[0]?.surname_list[0]?.surname).toBe("Scragg");
  });

  it("refuses any name that contains ?", () => {
    for (const name of ["Frank ???", "Gordon Bamsey ?", "?oralie ???", "Jo?n Smith"]) {
      expect(() => grampsPersonFromImmichName(name)).toThrow(UncertainPersonNameError);
      expect(canCreateGrampsPerson(name)).toBe(false);
    }
    expect(canCreateGrampsPerson("Fred Bamsey")).toBe(true);
    expect(canCreateGrampsPerson("")).toBe(true);
  });
});
