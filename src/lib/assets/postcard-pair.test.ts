import { describe, expect, it } from "vitest";
import {
  collapsePostcardPairs,
  findPostcardWritingMate,
  parsePostcardFileName,
  postcardMateFileName,
  postcardPictureId,
} from "./postcard-pair";

function named(id: string, originalFileName: string) {
  return { id, originalFileName };
}

const front = "card_2026-12-01_18-42-54_f.jpg";
const back = "card_2026-12-01_18-42-54_r.jpg";

describe("parsePostcardFileName", () => {
  it("reads the timestamp and side letter", () => {
    expect(parsePostcardFileName(front)).toEqual({
      stamp: "2026-12-01_18-42-54",
      side: "f",
    });
    expect(parsePostcardFileName(back)?.side).toBe("r");
  });

  it("ignores single-sided photo names and a one-second gap", () => {
    expect(parsePostcardFileName("photo_2026-12-01_18-42-54_f.jpg")).toBeNull();
    expect(parsePostcardFileName("card_2026-12-01_18-42-53_f.jpg")?.stamp).toBe(
      "2026-12-01_18-42-53",
    );
    expect(parsePostcardFileName("card_2026-12-01_19-00-00_r.jpg")?.stamp).toBe(
      "2026-12-01_19-00-00",
    );
  });
});

describe("postcardMateFileName", () => {
  it("swaps the side letter and keeps the timestamp", () => {
    expect(postcardMateFileName(front)).toBe(back);
    expect(postcardMateFileName(back)).toBe(front);
    expect(postcardMateFileName("card_2026-12-01_19-00-00_f.jpg")).toBe(
      "card_2026-12-01_19-00-00_r.jpg",
    );
    expect(postcardMateFileName("photo_2026-12-01_18-42-54.jpg")).toBeNull();
  });
});

describe("collapsePostcardPairs", () => {
  it("keeps the picture in place and drops the writing side", () => {
    const picture = named("pic", front);
    const writing = named("msg", back);
    const photo = named("solo", "photo_2026-12-01_18-42-54.jpg");
    const collapsed = collapsePostcardPairs([photo, picture, writing]);
    expect(collapsed.assets.map((asset) => asset.id)).toEqual(["solo", "pic"]);
    expect(collapsed.matesByPictureId.get("pic")).toBe(writing);
    expect(collapsed.hiddenWritingCount).toBe(1);
  });

  it("keeps the picture's place when the writing side is listed first", () => {
    const picture = named("pic", front);
    const writing = named("msg", back);
    const collapsed = collapsePostcardPairs([writing, picture]);
    expect(collapsed.assets.map((asset) => asset.id)).toEqual(["pic"]);
    expect(collapsed.matesByPictureId.get("pic")?.id).toBe("msg");
  });

  it("leaves a side alone when its mate is not in the list", () => {
    const onlyPicture = collapsePostcardPairs([named("pic", front)]);
    expect(onlyPicture.assets.map((asset) => asset.id)).toEqual(["pic"]);
    expect(onlyPicture.hiddenWritingCount).toBe(0);
    expect(onlyPicture.matesByPictureId.size).toBe(0);

    const onlyWriting = collapsePostcardPairs([named("msg", back)]);
    expect(onlyWriting.assets.map((asset) => asset.id)).toEqual(["msg"]);
    expect(onlyWriting.hiddenWritingCount).toBe(0);
  });

  it("does not pair cards whose timestamps differ by one second", () => {
    const collapsed = collapsePostcardPairs([
      named("a", front),
      named("b", "card_2026-12-01_18-42-53_r.jpg"),
    ]);
    expect(collapsed.assets).toHaveLength(2);
    expect(collapsed.hiddenWritingCount).toBe(0);
  });
});

describe("postcardPictureId", () => {
  it("resolves a hidden writing side to the picture id", () => {
    const picture = named("pic", front);
    const writing = named("msg", back);
    const collapse = collapsePostcardPairs([picture, writing]);
    expect(postcardPictureId("msg", collapse)).toBe("pic");
    expect(postcardPictureId("pic", collapse)).toBe("pic");
    expect(postcardPictureId("solo", collapse)).toBe("solo");
  });

  it("leaves a writing side alone when its picture is not loaded", () => {
    const collapse = collapsePostcardPairs([named("msg", back)]);
    expect(postcardPictureId("msg", collapse)).toBe("msg");
  });
});

describe("findPostcardWritingMate", () => {
  it("returns the writing side only for a picture that is loaded", () => {
    const writing = named("msg", back);
    const assets = [named("pic", front), writing];
    expect(findPostcardWritingMate(front, assets)).toBe(writing);
    expect(findPostcardWritingMate(back, assets)).toBeNull();
    expect(findPostcardWritingMate(front, [named("pic", front)])).toBeNull();
  });
});
