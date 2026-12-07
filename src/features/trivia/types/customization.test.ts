import { randomUUID } from "node:crypto";

import { TRIVIA_COPY } from "../copy";

import {
  DEFAULT_INTRO,
  DEFAULT_QUESTION_AUDIO,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
  introSchema,
  questionAudioSchema,
  readCustomization,
  settingsSchema,
  themeSchema,
} from "./customization";

const { errors } = TRIVIA_COPY;
const image = () => `images/${randomUUID()}.webp`;
const audio = () => `audio/${randomUUID()}.mp3`;
const firstError = (result: { success: boolean; error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message;

describe("customization schemas", () => {
  it("fill every field with defaults from an empty object", () => {
    expect(DEFAULT_THEME).toMatchObject({ preset: "vinilo", headingFont: "bricolage", bodyFont: "geist", radius: 16, background: { kind: "solid" } });
    expect(DEFAULT_THEME.answerColors.perPosition).toHaveLength(6);
    expect(DEFAULT_INTRO).toMatchObject({ enabled: false, durationSeconds: 30, skippable: true, images: [], music: null });
    expect(DEFAULT_SETTINGS).toMatchObject({ timerSeconds: 20, points: 1000, transition: "slide", revealMode: "each" });
    expect(DEFAULT_SETTINGS.sounds.correct).toEqual({ enabled: true, source: { kind: "builtin", id: "chime" }, volume: 0.8 });
    expect(DEFAULT_QUESTION_AUDIO).toEqual({ autoplay: true, allowReplay: true, optionsDelaySeconds: 0 });
  });

  it("keep the fields that are set and default the rest", () => {
    const theme = themeSchema.parse({ colors: { accent: "#FF00AA" } });
    expect(theme.colors.accent).toBe("#ff00aa");
    expect(theme.colors.background).toBe(DEFAULT_THEME.colors.background);
  });

  it("refuse colors that are not #rrggbb", () => {
    expect(firstError(themeSchema.safeParse({ colors: { accent: "red" } }))).toBe(errors.badColor);
    expect(firstError(themeSchema.safeParse({ colors: { accent: "#fff" } }))).toBe(errors.badColor);
  });

  it("refuse an answer palette that is not one color per position", () => {
    expect(themeSchema.safeParse({ answerColors: { perPosition: ["#000000"] } }).success).toBe(false);
  });

  it.each([
    [{ timerSeconds: 4 }, errors.timerRange],
    [{ timerSeconds: 121 }, errors.timerRange],
    [{ points: 0 }, errors.pointsRange],
    [{ points: 10_001 }, errors.pointsRange],
  ])("refuse settings out of range: %o", (input, message) => {
    expect(firstError(settingsSchema.safeParse(input))).toBe(message);
  });

  it("accept media paths only in their own kind", () => {
    expect(introSchema.safeParse({ images: [image()], music: { path: audio(), durationMs: 24_000 } }).success).toBe(true);
    expect(firstError(introSchema.safeParse({ images: [audio()] }))).toBe(errors.badMedia);
    expect(themeSchema.safeParse({ background: { kind: "image", imagePath: image(), overlayColor: "#000000", overlayOpacity: 0.4 } }).success).toBe(true);
    expect(themeSchema.safeParse({ background: { kind: "image", imagePath: "../secret", overlayColor: "#000000", overlayOpacity: 0.4 } }).success).toBe(false);
    expect(settingsSchema.safeParse({ sounds: { tick: { source: { kind: "upload", path: audio() } } } }).success).toBe(true);
    expect(settingsSchema.safeParse({ sounds: { tick: { source: { kind: "upload", path: image() } } } }).success).toBe(false);
  });

  it("cap the intro images, the intro length and the options delay", () => {
    expect(firstError(introSchema.safeParse({ images: Array.from({ length: 7 }, image) }))).toBe(errors.tooManyImages);
    expect(introSchema.safeParse({ durationSeconds: 301 }).success).toBe(false);
    expect(questionAudioSchema.safeParse({ optionsDelaySeconds: 31 }).success).toBe(false);
  });

  it("refuse an unknown background or sound", () => {
    expect(themeSchema.safeParse({ background: { kind: "video" } }).success).toBe(false);
    expect(settingsSchema.safeParse({ sounds: { tick: { source: { kind: "builtin", id: "laser" } } } }).success).toBe(false);
  });
});

describe("readCustomization", () => {
  it("parses a stored value, treating null as empty", () => {
    expect(readCustomization(settingsSchema, { points: 500 }, DEFAULT_SETTINGS).points).toBe(500);
    expect(readCustomization(settingsSchema, null, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it("falls back when the stored value no longer validates", () => {
    expect(readCustomization(settingsSchema, { timerSeconds: 999 }, DEFAULT_SETTINGS)).toBe(DEFAULT_SETTINGS);
  });
});
