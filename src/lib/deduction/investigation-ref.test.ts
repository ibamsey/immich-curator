import { describe, expect, it } from "vitest";
import {
  REF_ALPHABET,
  isInvestigationRef,
  isScopeUuid,
  randomInvestigationRef,
} from "@/lib/deduction/investigation-ref";

describe("investigation refs", () => {
  it("uses only the unambiguous alphabet", () => {
    const sample = randomInvestigationRef(() => 0.99);
    expect(sample).toHaveLength(4);
    expect([...sample].every((char) => REF_ALPHABET.includes(char))).toBe(true);
    expect(REF_ALPHABET).not.toMatch(/[01OI]/);
  });

  it("accepts a ref and rejects a uuid", () => {
    expect(isInvestigationRef("7K2Q")).toBe(true);
    expect(isInvestigationRef("7K2I")).toBe(false);
    expect(isScopeUuid("85c629d3-eefc-4751-b3a9-f27e6f468592")).toBe(true);
    expect(isInvestigationRef("85c629d3-eefc-4751-b3a9-f27e6f468592")).toBe(false);
  });
});
