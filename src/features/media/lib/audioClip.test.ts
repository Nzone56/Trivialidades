// @vitest-environment node
import { canClip, clampClip, CLIP_FADE_SECONDS, computePeaks, defaultClip, fadeGain, formatClipTime, sliceClip } from "./audioClip";
import { encodeMp3, floatTo16Bit } from "./encodeMp3";
import { sniffMime } from "./sniffMime";

describe("clip range", () => {
  it("defaults to the first 24 s, or the whole song when shorter", () => {
    expect(defaultClip(240)).toEqual({ start: 0, length: 24 });
    expect(defaultClip(12.34)).toEqual({ start: 0, length: 12.3 });
  });

  it("keeps the length between 5 and 45 s", () => {
    expect(clampClip({ start: 0, length: 2 }, 240)).toEqual({ start: 0, length: 5 });
    expect(clampClip({ start: 0, length: 90 }, 240)).toEqual({ start: 0, length: 45 });
    expect(clampClip({ start: 10, length: 30.04 }, 240)).toEqual({ start: 10, length: 30 });
  });

  it("keeps the window inside the song", () => {
    expect(clampClip({ start: 230, length: 24 }, 240)).toEqual({ start: 216, length: 24 });
    expect(clampClip({ start: -3, length: 24 }, 240)).toEqual({ start: 0, length: 24 });
  });

  it("recovers from non-numbers typed in the inputs", () => {
    expect(clampClip({ start: Number.NaN, length: Number.NaN }, 240)).toEqual({ start: 0, length: 24 });
  });

  it("knows when a song is too short", () => {
    expect(canClip(4.9)).toBe(false);
    expect(canClip(5)).toBe(true);
  });
});

describe("computePeaks", () => {
  it("returns the loudest sample per bucket across channels", () => {
    const left = new Float32Array([0.1, -0.5, 0.2, 0.0]);
    const right = new Float32Array([0.0, 0.1, -0.9, 0.3]);
    expect(computePeaks([left, right], 2).map((peak) => Number(peak.toFixed(2)))).toEqual([0.5, 0.9]);
  });

  it("handles silence, empty input and more buckets than samples", () => {
    expect(computePeaks([], 10)).toEqual([]);
    expect(computePeaks([new Float32Array(4)], 0)).toEqual([]);
    expect(computePeaks([new Float32Array([1, 2])], 4)).toEqual([1, 1, 1, 1]);
  });
});

describe("fade", () => {
  it("ramps in and out at the edges only", () => {
    expect(fadeGain(0, 100, 10)).toBe(0);
    expect(fadeGain(5, 100, 10)).toBe(0.5);
    expect(fadeGain(50, 100, 10)).toBe(1);
    expect(fadeGain(99, 100, 10)).toBe(0);
    expect(fadeGain(0, 100, 0)).toBe(1);
  });

  it("slices the clip, fades it, and leaves the song untouched", () => {
    const rate = 100;
    const song = new Float32Array(10 * rate).fill(1);
    const [clip] = sliceClip([song], rate, { start: 2, length: 5 }, true);
    expect(clip).toHaveLength(5 * rate);
    expect(clip?.[0]).toBe(0);
    expect(clip?.[Math.round(CLIP_FADE_SECONDS * rate)]).toBe(1);
    expect(song.every((sample) => sample === 1)).toBe(true);

    const [plain] = sliceClip([song], rate, { start: 2, length: 5 }, false);
    expect(plain?.[0]).toBe(1);
  });
});

describe("formatClipTime", () => {
  it("formats minutes and tenths", () => {
    expect(formatClipTime(83.44)).toBe("1:23.4");
    expect(formatClipTime(5)).toBe("0:05.0");
    expect(formatClipTime(-1)).toBe("0:00.0");
  });
});

describe("encodeMp3", () => {
  const sine = (seconds: number, rate: number) => Float32Array.from({ length: seconds * rate }, (_, index) => Math.sin((index / rate) * 2 * Math.PI * 440) * 0.5);

  it("converts floats to clipped 16-bit PCM", () => {
    expect([...floatTo16Bit(new Float32Array([0, 1, -1, 2, -2]))]).toEqual([0, 32767, -32768, 32767, -32768]);
  });

  it("encodes stereo to an MP3 of about 128 kbps that the server accepts", () => {
    const rate = 44_100;
    const progress: number[] = [];
    const mp3 = encodeMp3([sine(5, rate), sine(5, rate)], rate, 128, (value) => progress.push(value));
    expect(sniffMime(mp3)).toBe("audio/mpeg");
    // 5 s × 128 kbps = 80 KB, plus a frame or two of padding.
    expect(mp3.byteLength).toBeGreaterThan(75_000);
    expect(mp3.byteLength).toBeLessThan(85_000);
    expect(progress.at(-1)).toBe(1);
    expect(progress.length).toBeGreaterThan(1);
  });

  it("encodes mono, and refuses no channels", () => {
    expect(sniffMime(encodeMp3([sine(1, 44_100)], 44_100, 128))).toBe("audio/mpeg");
    expect(() => encodeMp3([], 44_100, 128)).toThrow();
  });
});
