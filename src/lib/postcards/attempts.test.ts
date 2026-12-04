import { describe, expect, it } from "vitest";
import { nextAttempt, requestId, shouldSubmit } from "./attempts";

describe("shouldSubmit", () => {
  it("includes a card with no attempt", () => {
    expect(shouldSubmit(null, false)).toBe(true);
  });

  it("retries a failed or expired attempt and leaves an open batch alone", () => {
    expect(shouldSubmit({ status: "failed", attempt: 1 }, false)).toBe(true);
    expect(shouldSubmit({ status: "expired", attempt: 1 }, false)).toBe(true);
    expect(shouldSubmit({ status: "submitted", attempt: 1 }, false)).toBe(false);
    expect(shouldSubmit({ status: "submitted", attempt: 1 }, true)).toBe(false);
  });

  it("skips a completed attempt unless force is set", () => {
    expect(shouldSubmit({ status: "completed", attempt: 1 }, false)).toBe(false);
    expect(shouldSubmit({ status: "completed", attempt: 1 }, true)).toBe(true);
  });
});

describe("request ids", () => {
  it("numbers the next attempt from the rows already stored", () => {
    expect(nextAttempt([])).toBe(1);
    expect(nextAttempt([1])).toBe(2);
    expect(nextAttempt([1, 3])).toBe(4);
    expect(requestId("2026-12-01_18-42-54", 1)).toBe(
      "2026-12-01_18-42-54-r-pass1-a1",
    );
    expect(requestId("2026-12-01_18-42-54", 2)).toBe(
      "2026-12-01_18-42-54-r-pass1-a2",
    );
  });
});
