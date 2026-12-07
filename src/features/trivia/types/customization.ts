import { z } from "zod";

import { isAudioPath, isImagePath } from "@/features/media/lib/paths";
import { AUDIO_MAX_DURATION_MS, AUDIO_MIN_DURATION_MS } from "@/features/media/types/upload";

import { TRIVIA_COPY } from "../copy";

const { errors } = TRIVIA_COPY;

/*
 * A trivia's customization (#6): `theme`, `intro` and `settings` JSON columns, plus per-question overrides.
 * One schema per column, shared by the builder, the Server Actions and the player. Every field has a default, so `{}`
 * (a trivia never customized) parses to the defaults and new fields never break saved trivias.
 */

/** The curated fonts (declared with next/font in `app/fonts.ts`). */
export const FONT_IDS = ["bricolage", "geist", "spaceGrotesk", "outfit", "dmSans", "nunito", "syne", "fraunces", "playfair", "bebas", "righteous", "pacifico"] as const;
export const PRESET_IDS = ["vinilo", "neon", "fiesta", "clasico"] as const;
export const BACKGROUND_KINDS = ["solid", "gradient", "image", "pattern"] as const;
export const PATTERNS = ["dots", "grid", "waves", "vinyl"] as const;
export const ANSWER_LAYOUTS = ["grid", "list"] as const;
export const OPTION_LABELS = ["letters", "numbers", "shapes", "none"] as const;
export const TRANSITIONS = ["fade", "slide", "zoom", "flip", "curtain", "none"] as const;
export const TRANSITION_SPEEDS = ["slow", "normal", "fast"] as const;
export const REVEAL_MODES = ["each", "end"] as const;
export const INTRO_ENTRANCES = ["fade", "rise", "zoom", "letters"] as const;
export const INTRO_LAYOUTS = ["collage", "slideshow"] as const;
export const SOUND_KEYS = ["tick", "correct", "wrong", "timeUp", "results"] as const;
export const BUILTIN_SOUND_IDS = ["tick-wood", "tick-beep", "chime", "arpeggio", "coin", "buzz", "thud", "descend", "gong", "alarm", "fanfare", "sparkle"] as const;

export type FontId = (typeof FONT_IDS)[number];
export type PresetId = (typeof PRESET_IDS)[number];
export type BackgroundKind = (typeof BACKGROUND_KINDS)[number];
export type TransitionKind = (typeof TRANSITIONS)[number];
export type TransitionSpeed = (typeof TRANSITION_SPEEDS)[number];
export type IntroEntrance = (typeof INTRO_ENTRANCES)[number];
export type SoundKey = (typeof SOUND_KEYS)[number];
export type BuiltinSoundId = (typeof BUILTIN_SOUND_IDS)[number];

export const MAX_ANSWER_COLORS = 6;
export const TIMER_MIN = 5;
export const TIMER_MAX = 120;
export const POINTS_MIN = 1;
export const POINTS_MAX = 10_000;
export const RADIUS_MAX = 32;
export const INTRO_MIN_SECONDS = 5;
export const INTRO_MAX_SECONDS = 300;
export const INTRO_TITLE_MAX = 80;
export const INTRO_SUBTITLE_MAX = 160;
export const INTRO_MAX_IMAGES = 6;
export const OUTRO_MESSAGE_MAX = 200;
export const OPTIONS_DELAY_MAX = 30;

const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, errors.badColor)
  .transform((value) => value.toLowerCase());
const imagePath = z.string().refine(isImagePath, errors.badMedia);
const audioPath = z.string().refine(isAudioPath, errors.badMedia);

/** The default look: the brand's dark ink with the lime accent (the "Vinilo" preset). */
export const DEFAULT_COLORS = {
  background: "#0e0f07",
  surface: "#1a1c12",
  text: "#f5f3e8",
  accent: "#cff846",
  correct: "#4ade80",
  wrong: "#f87171",
  timer: "#cff846",
  timerWarning: "#fbbf24",
};
export const DEFAULT_ANSWER_COLORS = ["#cff846", "#f5f3e8", "#7dd3fc", "#f9a8d4", "#fdba74", "#c4b5fd"];

export const backgroundSchema = z.discriminatedUnion(
  "kind",
  [
    // Solid uses the theme's background color.
    z.object({ kind: z.literal("solid") }),
    z.object({ kind: z.literal("gradient"), from: color, to: color, angle: z.number().int().min(0).max(360) }),
    z.object({ kind: z.literal("image"), imagePath, overlayColor: color, overlayOpacity: z.number().min(0).max(1) }),
    z.object({ kind: z.literal("pattern"), pattern: z.enum(PATTERNS), color, animated: z.boolean() }),
  ],
  { error: errors.badCustomization }
);
export type Background = z.infer<typeof backgroundSchema>;

export const themeSchema = z.object({
  /** The preset the theme started from; `custom` once a token was edited. */
  preset: z.enum([...PRESET_IDS, "custom"]).default("vinilo"),
  headingFont: z.enum(FONT_IDS).default("bricolage"),
  bodyFont: z.enum(FONT_IDS).default("geist"),
  colors: z
    .object({
      background: color.default(DEFAULT_COLORS.background),
      surface: color.default(DEFAULT_COLORS.surface),
      text: color.default(DEFAULT_COLORS.text),
      accent: color.default(DEFAULT_COLORS.accent),
      correct: color.default(DEFAULT_COLORS.correct),
      wrong: color.default(DEFAULT_COLORS.wrong),
      timer: color.default(DEFAULT_COLORS.timer),
      timerWarning: color.default(DEFAULT_COLORS.timerWarning),
    })
    .prefault({}),
  answerColors: z
    .object({
      /** `shared`: every answer button uses `shared`; `perPosition`: button n uses `perPosition[n]`. */
      mode: z.enum(["shared", "perPosition"]).default("shared"),
      shared: color.default(DEFAULT_COLORS.surface),
      perPosition: z.array(color).length(MAX_ANSWER_COLORS).default(DEFAULT_ANSWER_COLORS),
    })
    .prefault({}),
  background: backgroundSchema.default({ kind: "solid" }),
  /** Corner roundness in px. */
  radius: z.number().int().min(0).max(RADIUS_MAX).default(16),
  answerLayout: z.enum(ANSWER_LAYOUTS).default("grid"),
  optionLabels: z.enum(OPTION_LABELS).default("letters"),
});
export type Theme = z.infer<typeof themeSchema>;

export const introSchema = z.object({
  enabled: z.boolean().default(false),
  durationSeconds: z.number().int().min(INTRO_MIN_SECONDS, errors.badCustomization).max(INTRO_MAX_SECONDS, errors.badCustomization).default(30),
  skippable: z.boolean().default(true),
  title: z.string().trim().max(INTRO_TITLE_MAX, errors.textTooLong).default(""),
  subtitle: z.string().trim().max(INTRO_SUBTITLE_MAX, errors.textTooLong).default(""),
  images: z.array(imagePath).max(INTRO_MAX_IMAGES, errors.tooManyImages).default([]),
  imageLayout: z.enum(INTRO_LAYOUTS).default("collage"),
  music: z
    .object({
      path: audioPath,
      durationMs: z.number().int().min(AUDIO_MIN_DURATION_MS, errors.badMedia).max(AUDIO_MAX_DURATION_MS, errors.badMedia),
    })
    .nullable()
    .default(null),
  background: backgroundSchema.default({ kind: "solid" }),
  entrance: z.enum(INTRO_ENTRANCES).default("rise"),
});
export type Intro = z.infer<typeof introSchema>;

export const soundSourceSchema = z.discriminatedUnion(
  "kind",
  [z.object({ kind: z.literal("builtin"), id: z.enum(BUILTIN_SOUND_IDS) }), z.object({ kind: z.literal("upload"), path: audioPath })],
  { error: errors.badCustomization }
);
export type SoundSource = z.infer<typeof soundSourceSchema>;

const sound = (id: BuiltinSoundId) =>
  z
    .object({
      enabled: z.boolean().default(true),
      source: soundSourceSchema.default({ kind: "builtin", id }),
      volume: z.number().min(0).max(1).default(0.8),
    })
    .prefault({});

export const soundsSchema = z
  .object({
    tick: sound("tick-wood"),
    correct: sound("chime"),
    wrong: sound("buzz"),
    timeUp: sound("gong"),
    results: sound("fanfare"),
  })
  .prefault({});
export type Sounds = z.infer<typeof soundsSchema>;
export type SoundSetting = Sounds[SoundKey];

export const settingsSchema = z.object({
  /** Default per-question timer; questions may override it. */
  timerSeconds: z.number().int().min(TIMER_MIN, errors.timerRange).max(TIMER_MAX, errors.timerRange).default(20),
  points: z.number().int().min(POINTS_MIN, errors.pointsRange).max(POINTS_MAX, errors.pointsRange).default(1000),
  speedBonus: z.boolean().default(true),
  shuffleQuestions: z.boolean().default(false),
  shuffleOptions: z.boolean().default(false),
  /** `each`: show right/wrong after every answer; `end`: only on the results screen. */
  revealMode: z.enum(REVEAL_MODES).default("each"),
  /** The 3-2-1 before each question. */
  countdown: z.boolean().default(true),
  transition: z.enum(TRANSITIONS).default("slide"),
  transitionSpeed: z.enum(TRANSITION_SPEEDS).default("normal"),
  outro: z
    .object({
      message: z.string().trim().max(OUTRO_MESSAGE_MAX, errors.textTooLong).default(""),
      imagePath: imagePath.nullable().default(null),
      confetti: z.boolean().default(true),
    })
    .prefault({}),
  sounds: soundsSchema,
});
export type Settings = z.infer<typeof settingsSchema>;

/** Per-question audio behavior (`questions.audio`). */
export const questionAudioSchema = z
  .object({
    autoplay: z.boolean().default(true),
    allowReplay: z.boolean().default(true),
    /** Seconds of listening before the options show (0 = at once). */
    optionsDelaySeconds: z.number().int().min(0, errors.badCustomization).max(OPTIONS_DELAY_MAX, errors.badCustomization).default(0),
  })
  .prefault({});
export type QuestionAudio = z.infer<typeof questionAudioSchema>;

export const DEFAULT_THEME: Theme = themeSchema.parse({});
export const DEFAULT_INTRO: Intro = introSchema.parse({});
export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});
export const DEFAULT_QUESTION_AUDIO: QuestionAudio = questionAudioSchema.parse(undefined);

/**
 * Reads a stored customization column. A value that no longer validates (hand-edited, or from a removed option)
 * falls back to the defaults instead of breaking the builder or the player.
 */
export function readCustomization<T>(schema: z.ZodType<T>, value: unknown, fallback: T): T {
  const parsed = schema.safeParse(value ?? {});
  return parsed.success ? parsed.data : fallback;
}
