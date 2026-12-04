import { describe, expect, it } from "vitest";
import {
  attachmentContentDisposition,
  originalDownloadPath,
} from "./asset-original-path";

describe("originalDownloadPath", () => {
  it("adds the saved filename without changing the original path", () => {
    expect(originalDownloadPath("abc", "scan.jpg")).toBe(
      "/api/immich/assets/abc/original?filename=scan.jpg",
    );
  });
});

describe("attachmentContentDisposition", () => {
  it("marks the file as a download and keeps a plain name", () => {
    expect(attachmentContentDisposition("scan.jpg")).toBe(
      `attachment; filename="scan.jpg"; filename*=UTF-8''scan.jpg`,
    );
  });

  it("strips quotes and line breaks from the name", () => {
    expect(attachmentContentDisposition('say "hi"\n.jpg')).toBe(
      `attachment; filename="say _hi__.jpg"; filename*=UTF-8''say%20_hi__.jpg`,
    );
  });
});
