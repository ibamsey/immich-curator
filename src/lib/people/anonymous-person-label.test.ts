import { describe, expect, it } from "vitest";
import {
  anonymousPersonCode,
  personDisplayName,
} from "./anonymous-person-label";

describe("anonymousPersonCode", () => {
  it("uses a P- prefix and the last four characters of the person id", () => {
    expect(anonymousPersonCode("550e8400-e29b-41d4-a716-446655440000")).toBe(
      "P-0000",
    );
    expect(anonymousPersonCode("abcdef12")).toBe("P-ef12");
  });
});

describe("personDisplayName", () => {
  const id = "550e8400-e29b-41d4-a716-4466554400ab";

  it("shows the stored name when one exists", () => {
    expect(personDisplayName({ id, name: "Ada Lovelace" })).toBe("Ada Lovelace");
  });

  it("shows the display code when the person exists but has no name", () => {
    expect(personDisplayName({ id, name: "  " })).toBe("P-00ab");
    expect(personDisplayName({ id, name: "" }, "Unknown")).toBe("P-00ab");
  });

  it("uses the fallback when there is no person", () => {
    expect(personDisplayName(null, "Unknown")).toBe("Unknown");
    expect(personDisplayName(undefined)).toBe("Unnamed");
  });
});
