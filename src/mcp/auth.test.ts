import { describe, expect, it } from "vitest";
import { bearerMatches } from "@/mcp/auth";

describe("bearerMatches", () => {
  it("accepts the same token and rejects a missing or different one", () => {
    expect(bearerMatches("Bearer secret-token", "secret-token")).toBe(true);
    expect(bearerMatches("Bearer other-token", "secret-token")).toBe(false);
    expect(bearerMatches(undefined, "secret-token")).toBe(false);
    expect(bearerMatches("secret-token", "secret-token")).toBe(false);
    expect(bearerMatches("Bearer secret-token", "")).toBe(false);
  });
});
