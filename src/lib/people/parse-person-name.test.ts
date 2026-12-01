import { describe, expect, it } from "vitest";
import { parsePersonName } from "@/lib/people/parse-person-name";
import { matchParsedNames } from "@/lib/people/match-person-name";

describe("parsePersonName", () => {
  it("parses a plain given name and surname", () => {
    const parsed = parsePersonName("Fred Bamsey");
    expect(parsed.given).toEqual(["Fred"]);
    expect(parsed.surname).toBe("Bamsey");
    expect(parsed.conventional).toBe("Fred Bamsey");
  });

  it("parses an unknown surname", () => {
    const parsed = parsePersonName("Edie ???");
    expect(parsed.given).toEqual(["Edie"]);
    expect(parsed.surname).toBeNull();
    expect(parsed.unknownParts).toEqual(["surname"]);
  });

  it("parses nee with irregular spacing", () => {
    const parsed = parsePersonName("Ena Scragg ( nee French)");
    expect(parsed.given).toEqual(["Ena"]);
    expect(parsed.surname).toBe("Scragg");
    expect(parsed.maidenName).toBe("French");
    expect(parsed.issues).toContain("irregular spacing");
    expect(parsed.conventional).toBe("Ena Scragg (nee French)");
  });

  it("parses a stray extra bracket on nee", () => {
    const parsed = parsePersonName("Edna Harvey (nee Brain))");
    expect(parsed.maidenName).toBe("Brain");
    expect(parsed.surname).toBe("Harvey");
    expect(parsed.issues).toContain("stray bracket");
  });

  it("reads (Bill) after William as a nickname", () => {
    const parsed = parsePersonName("William Bamsey (Bill)");
    expect(parsed.nicknames).toEqual(["Bill"]);
    expect(parsed.alternates).toEqual([]);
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
    expect(matchParsedNames(parsed, { given: ["Coralie"], surname: null })?.grade).toBe("pattern");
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
    expect(parsed.given).toEqual(["S.R.A"]);
    expect(parsed.surname).toBe("Hankey");
  });

  it("treats aka lodger as a role", () => {
    const parsed = parsePersonName("Bill French (aka lodger)");
    expect(parsed.given).toEqual(["Bill"]);
    expect(parsed.surname).toBe("French");
    expect(parsed.role).toBe("lodger");
    expect(parsed.nicknames).toEqual([]);
  });

  it("flags a single word", () => {
    const parsed = parsePersonName("Powell");
    expect(parsed.given).toEqual([]);
    expect(parsed.surname).toBeNull();
    expect(parsed.alternates).toEqual(["Powell"]);
    expect(parsed.issues).toContain("single word");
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

  it("does not match Ned to a maiden-name mark", () => {
    const match = matchParsedNames(parsePersonName("Ned"), {
      given: ["Rose"],
      surname: "Partridge",
      maidenName: "Warren",
    });
    expect(match).toBeNull();
  });

  it("matches a second given name and a married surname", () => {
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
