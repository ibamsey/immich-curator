import { describe, expect, it } from "vitest";
import { PROMPT_TEXT } from "./prompt";
import { assertJsonlSize, buildBatchLine, BATCH_BYTE_LIMIT } from "./jsonl";

describe("buildBatchLine", () => {
  it("sends the prompt and the image to the responses endpoint", () => {
    const line = buildBatchLine(
      "2026-12-01_18-42-54-r-pass1-a1",
      "gpt-6.1-terra",
      "data:image/jpeg;base64,YQ==",
    );
    expect(line.custom_id).toBe("2026-12-01_18-42-54-r-pass1-a1");
    expect(line.method).toBe("POST");
    expect(line.url).toBe("/v1/responses");
    expect(line.body.model).toBe("gpt-6.1-terra");
    expect(line.body.input[0].content).toEqual([
      { type: "input_text", text: PROMPT_TEXT },
      { type: "input_image", image_url: "data:image/jpeg;base64,YQ==" },
    ]);
  });

  it("rejects a JSONL larger than 200 MB", () => {
    expect(() => assertJsonlSize("ok")).not.toThrow();
    expect(() => assertJsonlSize("x".repeat(BATCH_BYTE_LIMIT + 1))).toThrow(
      /200 MB/,
    );
  });
});
