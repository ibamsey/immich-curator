import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();

vi.mock("@/lib/gramps/db", () => ({
  familyIntegrationPool: () => ({ query }),
}));

import { insertEvidence } from "@/lib/deduction/ledger";

describe("insertEvidence sessions", () => {
  beforeEach(() => {
    query.mockReset();
  });

  it("does not attach an operator note to an open session", async () => {
    query.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO deduction_evidence")) {
        return {
          rows: [
            {
              id: "e1",
              scopeId: "s1",
              kind: "annotation",
              statement: "A note",
              data: {},
              source: {},
              strength: "moderate",
              independenceKey: null,
              recordedBy: "ian@example",
              recordedAt: "2026-11-21T00:00:00.000Z",
            },
          ],
        };
      }
      return { rows: [] };
    });
    await insertEvidence({
      scopeId: "s1",
      kind: "annotation",
      statement: "A note",
      data: {},
      source: {},
      strength: "moderate",
      recordedBy: "ian@example",
      subjects: [],
      attachSession: false,
    });
    const sql = query.mock.calls.map((call) => String(call[0])).join("\n");
    expect(sql).not.toContain("deduction_session");
    expect(sql).toContain("INSERT INTO deduction_evidence");
  });
});
