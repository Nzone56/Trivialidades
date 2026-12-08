import { parseByteRange } from "./byteRange";
import { findMediaPaths, isAudioPath, isImagePath, isMediaPath, mediaPath, mediaUrl } from "./paths";
import { exceedsQuota } from "./quota";
import { sniffMime } from "./sniffMime";

const ID = "0b9c6b7e-7a43-4f7e-9d0e-2c1f5a8b9e10";

describe("mediaPath / isMediaPath / mediaUrl", () => {
  it("builds a random path per kind with the extension of its type", () => {
    expect(mediaPath("image", "image/webp", ID)).toBe(`images/${ID}.webp`);
    expect(mediaPath("image", "image/jpeg", ID)).toBe(`images/${ID}.jpg`);
    expect(mediaPath("image", "image/png", ID)).toBe(`images/${ID}.png`);
    expect(mediaPath("audio", "audio/mpeg", ID)).toBe(`audio/${ID}.mp3`);
    expect(mediaUrl(`audio/${ID}.mp3`)).toBe(`/media/audio/${ID}.mp3`);
  });

  it("accepts only paths mediaPath can produce", () => {
    expect(isMediaPath(`images/${ID}.webp`)).toBe(true);
    expect(isMediaPath(`audio/${ID}.mp3`)).toBe(true);
    for (const path of [`audio/${ID}.webp`, `images/${ID}.mp3`, `images/../${ID}.webp`, `other/${ID}.webp`, "images/abc.webp", `images/${ID}.webp/x`]) {
      expect(isMediaPath(path)).toBe(false);
    }
  });
});

describe("sniffMime", () => {
  const bytes = (...values: number[]) => new Uint8Array(values);
  const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

  it.each([
    ["WebP", bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")), "image/webp"],
    ["PNG", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), "image/png"],
    ["JPEG", bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"],
    ["MP3 with an ID3 tag", bytes(...ascii("ID3"), 4), "audio/mpeg"],
    ["MP3 frame without a tag", bytes(0xff, 0xfb, 0x90), "audio/mpeg"],
  ])("detects %s", (_, input, expected) => {
    expect(sniffMime(input)).toBe(expected);
  });

  it.each([
    ["an empty file", bytes()],
    ["HTML", bytes(...ascii("<html>"))],
    ["a RIFF file that is not WebP", bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WAVE"))],
    ["an MPEG frame with the reserved layer", bytes(0xff, 0xf9)],
  ])("rejects %s", (_, input) => {
    expect(sniffMime(input)).toBeNull();
  });
});

describe("exceedsQuota", () => {
  it("refuses only what would pass 80% of the budget", () => {
    expect(exceedsQuota(700, 100, 1000)).toBe(false);
    expect(exceedsQuota(700, 101, 1000)).toBe(true);
    expect(exceedsQuota(0, 801, 1000)).toBe(true);
  });
});

describe("parseByteRange", () => {
  it("serves the whole file without a usable range", () => {
    expect(parseByteRange(null, 100)).toBeNull();
    expect(parseByteRange("bytes=-", 100)).toBeNull();
    expect(parseByteRange("bytes=0-1,5-6", 100)).toBeNull();
    expect(parseByteRange("items=0-1", 100)).toBeNull();
  });

  it("reads start-end, open-ended and suffix ranges, clamped to the file", () => {
    expect(parseByteRange("bytes=0-1", 100)).toEqual({ start: 0, end: 1 });
    expect(parseByteRange("bytes=10-", 100)).toEqual({ start: 10, end: 99 });
    expect(parseByteRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
    expect(parseByteRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseByteRange("bytes=-500", 100)).toEqual({ start: 0, end: 99 });
  });

  it("flags ranges outside the file", () => {
    expect(parseByteRange("bytes=100-", 100)).toBe("unsatisfiable");
    expect(parseByteRange("bytes=5-2", 100)).toBe("unsatisfiable");
    expect(parseByteRange("bytes=-0", 100)).toBe("unsatisfiable");
  });
});

describe("isImagePath / isAudioPath / findMediaPaths", () => {
  const id = "0b9c6b7e-7a43-4f7e-9d0e-2c1f5a8b9e10";

  it("tell images and clips apart", () => {
    expect(isImagePath(`images/${id}.webp`)).toBe(true);
    expect(isImagePath(`audio/${id}.mp3`)).toBe(false);
    expect(isAudioPath(`audio/${id}.mp3`)).toBe(true);
    expect(isAudioPath(`audio/${id}.mp3/../x`)).toBe(false);
  });

  it("finds every media path inside a text", () => {
    const json = JSON.stringify({ images: [`images/${id}.png`], music: { path: `audio/${id}.mp3` }, other: "images/nope.webp" });
    expect(findMediaPaths(json)).toEqual([`images/${id}.png`, `audio/${id}.mp3`]);
    expect(findMediaPaths("{}")).toEqual([]);
  });
});
