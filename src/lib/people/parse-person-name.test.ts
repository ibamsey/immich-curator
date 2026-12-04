import { describe, expect, it } from "vitest";
import { parsePersonName } from "@/lib/people/parse-person-name";
import { matchParsedNames } from "@/lib/people/match-person-name";
import { classifyPersonNameCompliance } from "@/lib/people/person-name-compliance";

describe("parsePersonName", () => {
  it("parses a plain given name and surname", () => {
    const parsed = parsePersonName("Fred Bamsey");
    expect(parsed.given).toEqual(["Fred"]);
    expect(parsed.middle).toEqual([]);
    expect(parsed.surname).toBe("Bamsey");
    expect(parsed.conventional).toBe("Fred Bamsey");
  });

  it("parses middle names", () => {
    const parsed = parsePersonName("John William Henry Bamsey");
    expect(parsed.given).toEqual(["John"]);
    expect(parsed.middle).toEqual(["William", "Henry"]);
    expect(parsed.surname).toBe("Bamsey");
  });

  it("parses an unknown surname", () => {
    const parsed = parsePersonName("Edie ???");
    expect(parsed.given).toEqual(["Edie"]);
    expect(parsed.surname).toBeNull();
    expect(parsed.unknownParts).toEqual(["surname"]);
  });

  it("parses an unknown middle name", () => {
    const parsed = parsePersonName("John ??? Bamsey");
    expect(parsed.given).toEqual(["John"]);
    expect(parsed.middle).toEqual([]);
    expect(parsed.unknownParts).toEqual(["middle"]);
    expect(parsed.surname).toBe("Bamsey");
  });

  it("parses an unknown given name with a later personal name", () => {
    const parsed = parsePersonName("??? Geoffrey Bamsey");
    expect(parsed.given).toEqual([]);
    expect(parsed.middle).toEqual(["Geoffrey"]);
    expect(parsed.unknownParts).toEqual(["given"]);
    expect(parsed.surname).toBe("Bamsey");
  });

  it("parses nee with irregular spacing", () => {
    const parsed = parsePersonName("Ena Scragg ( nee French)");
    expect(parsed.given).toEqual(["Ena"]);
    expect(parsed.surname).toBe("Scragg");
    expect(parsed.birthSurname).toBe("French");
    expect(parsed.issues).toContain("irregular spacing");
    expect(parsed.conventional).toBe("Ena Scragg (nee French)");
  });

  it("parses formerly and reorders markers in conventional", () => {
    const parsed = parsePersonName(
      "Rose Jones (aka Jim) (nee Warren) (formerly Smith)",
    );
    expect(parsed.surname).toBe("Jones");
    expect(parsed.birthSurname).toBe("Warren");
    expect(parsed.formerSurname).toBe("Smith");
    expect(parsed.nicknames).toEqual(["Jim"]);
    expect(parsed.conventional).toBe(
      "Rose Jones (nee Warren) (formerly Smith) (aka Jim)",
    );
  });

  it("parses a stray extra bracket on nee", () => {
    const parsed = parsePersonName("Edna Harvey (nee Brain))");
    expect(parsed.birthSurname).toBe("Brain");
    expect(parsed.surname).toBe("Harvey");
    expect(parsed.issues).toContain("stray bracket");
  });

  it("reads (Bill) after William as a nickname", () => {
    const parsed = parsePersonName("William Bamsey (Bill)");
    expect(parsed.nicknames).toEqual(["Bill"]);
    expect(parsed.alternates).toEqual([]);
    expect(parsed.conventional).toBe("William Bamsey (aka Bill)");
  });

  it("flags an ambiguous bare bracket", () => {
    const parsed = parsePersonName("Margret Michelmore (Steemson)");
    expect(parsed.alternates).toEqual(["Steemson"]);
    expect(parsed.issues).toContain("ambiguous bracket");
  });

  it("treats a trailing question mark as identity in doubt", () => {
    const parsed = parsePersonName("Gordon Bamsey ?");
    expect(parsed.given).toEqual(["Gordon"]);
    expect(parsed.surname).toBe("Bamsey");
    expect(parsed.uncertain.wholeName).toBe(true);
  });

  it("keeps a first-letter wildcard and unknown surname", () => {
    const parsed = parsePersonName("?oralie ???");
    expect(parsed.given).toEqual(["oralie"]);
    expect(parsed.unknownParts).toEqual(["surname"]);
    expect(parsed.uncertain.wildcards).toEqual(["?oralie"]);
  });

  it("treats [?] as a single unknown letter", () => {
    const parsed = parsePersonName("[?]oralie ???");
    expect(parsed.given).toEqual(["oralie"]);
    expect(parsed.uncertain.wildcards).toEqual(["?oralie"]);
    expect(matchParsedNames(parsed, { given: ["Coralie"], surname: null })?.grade).toBe(
      "pattern",
    );
  });

  it("parses a title with surname only", () => {
    const parsed = parsePersonName("Mrs. Fraser");
    expect(parsed.title).toBe("Mrs");
    expect(parsed.surname).toBe("Fraser");
    expect(parsed.unknownParts).toContain("given");
  });

  it("parses initials after a rank", () => {
    const parsed = parsePersonName("Col S.R.A. Hankey");
    expect(parsed.title).toBe("Col");
    expect(parsed.given).toEqual(["S.", "R.", "A."]);
    expect(parsed.middle).toEqual([]);
    expect(parsed.surname).toBe("Hankey");
    expect(parsed.conventional).toBe("Col. S. R. A. Hankey");
  });

  it("parses given name with middle initials", () => {
    const parsed = parsePersonName("John A. B. Bamsey");
    expect(parsed.given).toEqual(["John"]);
    expect(parsed.middle).toEqual(["A.", "B."]);
    expect(parsed.surname).toBe("Bamsey");
  });

  it("parses a suffix", () => {
    const parsed = parsePersonName("John Smith Jr");
    expect(parsed.surname).toBe("Smith");
    expect(parsed.suffix).toBe("Jr.");
    expect(parsed.conventional).toBe("John Smith Jr.");
  });

  it("treats aka lodger as a role", () => {
    const parsed = parsePersonName("Bill French (aka lodger)");
    expect(parsed.given).toEqual(["Bill"]);
    expect(parsed.surname).toBe("French");
    expect(parsed.role).toBe("lodger");
    expect(parsed.nicknames).toEqual([]);
    expect(parsed.issues).toContain("role nickname");
  });

  it("flags a single word", () => {
    const parsed = parsePersonName("Powell");
    expect(parsed.given).toEqual([]);
    expect(parsed.surname).toBeNull();
    expect(parsed.alternates).toEqual(["Powell"]);
    expect(parsed.issues).toContain("single word");
  });

  it("flips comma surname order while parsing", () => {
    const parsed = parsePersonName("Bamsey, John William");
    expect(parsed.given).toEqual(["John"]);
    expect(parsed.middle).toEqual(["William"]);
    expect(parsed.surname).toBe("Bamsey");
  });
});

describe("classifyPersonNameCompliance", () => {
  it("marks spacing-only nee fixes as format", () => {
    const result = classifyPersonNameCompliance("Ena Scragg ( nee French)");
    expect(result.class).toBe("format");
    expect(result.conventional).toBe("Ena Scragg (nee French)");
  });

  it("marks a bare bracket as decide", () => {
    const result = classifyPersonNameCompliance("Margret Michelmore (Steemson)");
    expect(result.class).toBe("decide");
    expect(result.conventional).toBeNull();
  });
});

describe("matchParsedNames", () => {
  it("matches Ned to Edward as a short form", () => {
    const match = matchParsedNames(parsePersonName("Ned Bamsey"), {
      given: ["Edward"],
      surname: "Bamsey",
    });
    expect(match?.grade).toBe("form");
    expect(match?.via).toMatch(/Ned/i);
  });

  it("does not match Ned to a birth-surname mark", () => {
    const match = matchParsedNames(parsePersonName("Ned"), {
      given: ["Rose"],
      surname: "Partridge",
      birthSurname: "Warren",
    });
    expect(match).toBeNull();
  });

  it("matches a middle name and a married surname", () => {
    const match = matchParsedNames(parsePersonName("Matilda Brain"), {
      given: ["Caroline", "Matilda"],
      surname: "Halliday",
      marriedSurnames: ["Brain"],
    });
    expect(match?.grade).toBe("form");
  });

  it("matches Lillian to Lilian with spelling plus married surname", () => {
    const match = matchParsedNames(parsePersonName("Lillian Bamsey"), {
      given: ["Lilian", "Helena"],
      surname: "Brian",
      marriedSurnames: ["Bamsey"],
    });
    expect(match?.grade).toBe("form");
  });

  it("matches a nee name to the birth surname", () => {
    const match = matchParsedNames(parsePersonName("Edna Harvey (nee Brain))"), {
      given: ["Edna", "Philis"],
      surname: "Brain",
    });
    expect(match?.grade).toBe("form");
  });

  it("matches a wildcard given name", () => {
    const match = matchParsedNames(parsePersonName("?oralie ???"), {
      given: ["Coralie"],
      surname: null,
    });
    expect(match?.grade).toBe("pattern");
  });

  it("grades the wildcard Immich name itself as pattern", () => {
    const parsed = parsePersonName("?oralie ???");
    const match = matchParsedNames(parsed, {
      given: [...parsed.given, ...parsed.uncertain.wildcards],
      surname: parsed.surname,
    });
    expect(match?.grade).toBe("pattern");
  });

  it("matches Geoffery to Geoffrey as spelling on a second given name", () => {
    const match = matchParsedNames(parsePersonName("Geoffery Bamsey"), {
      given: ["Bernard", "Geoffrey"],
      surname: "Bamsey",
    });
    expect(match?.grade).toBe("form");
  });
});