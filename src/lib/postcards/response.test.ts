import { describe, expect, it } from "vitest";
import { parseBatchLine } from "./response";

describe("parseBatchLine", () => {
  it("reads the four sections from a responses output", () => {
    const parsed = parseBatchLine({
      custom_id: "2026-12-01_18-42-54-r-pass1-a1",
      response: {
        status_code: 200,
        body: {
          output: [
            {
              content: [
                {
                  type: "output_text",
                  text: "Message\nDear Lil\n\nAddress\nNot present\n\nPostmark\nTORQUAY\n\nReview notes\nNone",
                },
              ],
            },
          ],
          usage: { input_tokens: 10 },
        },
      },
    });
    expect(parsed?.status).toBe("completed");
    expect(parsed?.sections?.message).toBe("Dear Lil");
    expect(parsed?.usage).toEqual({ input_tokens: 10 });
  });

  it("marks an error line as failed", () => {
    const parsed = parseBatchLine({
      custom_id: "card-a1",
      error: { message: "server error" },
    });
    expect(parsed?.status).toBe("failed");
    expect(parsed?.sections).toBeNull();
  });

  it("marks a reply with no headings as failed", () => {
    const parsed = parseBatchLine({
      custom_id: "card-a1",
      response: { status_code: 200, body: { output_text: "Dear Lil" } },
    });
    expect(parsed?.status).toBe("failed");
  });
});
