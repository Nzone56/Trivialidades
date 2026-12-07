import { DEFAULT_ANSWER_COLORS, type Background, type BackgroundKind, type Intro, type Settings, type Theme, type TransitionSpeed } from "../types/customization";

const LETTERS = "ABCDEF";
/** Shapes for option labels, in the classic quiz order. */
export const OPTION_SHAPES = ["▲", "◆", "●", "■", "★", "⬟"];

/** The visible label of option `index` (0-based) for a label style; empty for `none`. */
export function optionLabel(style: Theme["optionLabels"], index: number): string {
  switch (style) {
    case "letters":
      return LETTERS[index] ?? String(index + 1);
    case "numbers":
      return String(index + 1);
    case "shapes":
      return OPTION_SHAPES[index % OPTION_SHAPES.length] ?? "";
    case "none":
      return "";
  }
}

/** Seconds a screen transition takes at each speed. */
export const TRANSITION_SECONDS: Record<TransitionSpeed, number> = { slow: 0.9, normal: 0.55, fast: 0.3 };

/** A sensible starting background when the admin switches kinds, built from the theme's colors. */
export function defaultBackground(kind: BackgroundKind, colors: Theme["colors"]): Background {
  switch (kind) {
    case "solid":
      return { kind: "solid" };
    case "gradient":
      return { kind: "gradient", from: colors.background, to: colors.surface, angle: 160 };
    case "image":
      // The image path comes from the picker; until then the background stays as it was.
      throw new Error("An image background needs an image path");
    case "pattern":
      return { kind: "pattern", pattern: "dots", color: colors.surface, animated: false };
  }
}

/** Answer colors per position, padded with the defaults (e.g. when switching from shared to per position). */
export function perPositionColors(colors: readonly string[]): string[] {
  return DEFAULT_ANSWER_COLORS.map((fallback, index) => colors[index] ?? fallback);
}

/** Seconds as the builder shows them: 30 s, 1 min, 1 min 30 s. */
export function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} s`;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
}

/**
 * Every media file a trivia's customization uses: background images, intro images and music, the outro image, and
 * uploaded sounds. Read from the typed fields, never from free text such as titles.
 */
export function customizationMediaPaths(theme: Theme, intro: Intro, settings: Settings): string[] {
  const backgroundImage = (background: Background) => (background.kind === "image" ? [background.imagePath] : []);
  return [
    ...backgroundImage(theme.background),
    ...backgroundImage(intro.background),
    ...intro.images,
    ...(intro.music ? [intro.music.path] : []),
    ...(settings.outro.imagePath ? [settings.outro.imagePath] : []),
    ...Object.values(settings.sounds).flatMap((sound) => (sound.source.kind === "upload" ? [sound.source.path] : [])),
  ];
}
