import { mediaUrl } from "@/features/media/lib/paths";

import { MAX_ANSWER_COLORS, type Background, type Theme } from "../types/customization";

import { hexToRgb, readableTextOn } from "./contrast";
import { fontFamily } from "./fonts";

export type ThemeVars = Record<`--t-${string}`, string>;

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${r} ${g} ${b} / ${Math.round(alpha * 100) / 100})`;
}

/** Pattern layers drawn with CSS gradients (no image files). Each returns `[image, size]`. */
const PATTERN_LAYERS: Record<Extract<Background, { kind: "pattern" }>["pattern"], (color: string) => [string, string]> = {
  dots: (color) => [`radial-gradient(${color} 1.5px, transparent 1.6px)`, "22px 22px"],
  grid: (color) => [`linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`, "32px 32px"],
  waves: (color) => [`repeating-radial-gradient(circle at 0 100%, transparent 0 14px, ${color} 15px 16px, transparent 17px 30px)`, "60px 60px"],
  vinyl: (color) => [`repeating-radial-gradient(circle at 50% 50%, transparent 0 6px, ${color} 7px 8px)`, "auto"],
};

/** A background as CSS variables: color, image layers and size. Solid uses the theme's background color. */
export function backgroundVars(background: Background, backgroundColor: string): ThemeVars {
  switch (background.kind) {
    case "solid":
      return { "--t-bg-color": backgroundColor, "--t-bg-image": "none", "--t-bg-size": "auto" };
    case "gradient":
      return { "--t-bg-color": background.from, "--t-bg-image": `linear-gradient(${background.angle}deg, ${background.from}, ${background.to})`, "--t-bg-size": "cover" };
    case "image": {
      const overlay = rgba(background.overlayColor, background.overlayOpacity);
      return {
        "--t-bg-color": backgroundColor,
        "--t-bg-image": `linear-gradient(${overlay}, ${overlay}), url("${mediaUrl(background.imagePath)}")`,
        "--t-bg-size": "cover",
      };
    }
    case "pattern": {
      const [image, size] = PATTERN_LAYERS[background.pattern](background.color);
      return { "--t-bg-color": backgroundColor, "--t-bg-image": image, "--t-bg-size": size };
    }
  }
}

/** The fill of answer button `index` (0-based): one shared color, or one per position. */
export function answerColor(theme: Theme, index: number): string {
  const { answerColors } = theme;
  return answerColors.mode === "shared" ? answerColors.shared : (answerColors.perPosition[index % MAX_ANSWER_COLORS] ?? answerColors.shared);
}

/**
 * The theme as CSS variables for the player's (and the preview's) container. Components only read these variables,
 * so switching a theme never re-renders the screens. Text on accent and on each answer color is picked for contrast.
 */
export function themeToCssVars(theme: Theme): ThemeVars {
  const { colors } = theme;
  const vars: ThemeVars = {
    "--t-font-heading": fontFamily(theme.headingFont),
    "--t-font-body": fontFamily(theme.bodyFont),
    "--t-background": colors.background,
    "--t-surface": colors.surface,
    "--t-text": colors.text,
    "--t-text-muted": rgba(colors.text, 0.72),
    "--t-accent": colors.accent,
    "--t-accent-text": readableTextOn(colors.accent),
    "--t-correct": colors.correct,
    "--t-correct-text": readableTextOn(colors.correct),
    "--t-wrong": colors.wrong,
    "--t-wrong-text": readableTextOn(colors.wrong),
    "--t-timer": colors.timer,
    "--t-timer-warning": colors.timerWarning,
    "--t-radius": `${theme.radius}px`,
    // Nested surfaces get a smaller radius than their parent (CLAUDE.md §6).
    "--t-radius-inner": `${Math.round(theme.radius * 0.6)}px`,
    ...backgroundVars(theme.background, colors.background),
  };
  for (let index = 0; index < MAX_ANSWER_COLORS; index += 1) {
    const fill = answerColor(theme, index);
    vars[`--t-answer-${index + 1}`] = fill;
    vars[`--t-answer-text-${index + 1}`] = readableTextOn(fill);
  }
  return vars;
}
