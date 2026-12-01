import { describe, expect, it, vi } from "vitest";
import { CLOSE_OPEN_SESSION_SQL, closeOpenSessions } from "@/lib/deduction/sessions";

describe("closeOpenSessions", () => {
  it("closes a dangling visit as not closed", async () => {
    const query = vi.fn(async () => ({ rowCount: 1 }));
    await closeOpenSessions({ query }, "scope-1");
    expect(query).toHaveBeenCalledWith(CLOSE_OPEN_SESSION_SQL, ["scope-1"]);
    expect(CLOSE_OPEN_SESSION_SQL).toContain("'(not closed)'");
    expect(CLOSE_OPEN_SESSION_SQL).toContain("ended_at IS NULL");
  });
});
