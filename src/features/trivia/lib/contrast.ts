import type { Theme } from "../types/customization";

/** `#rrggbb` → [r, g, b] in 0–255. */
export function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** WCAG relative luminance. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colors, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const INK = "#0e0f07";
const PAPER = "#ffffff";

/** Black-ish or white text, whichever reads better on `background` (answer buttons, accent buttons). */
export function readableTextOn(background: string): string {
  return contrastRatio(INK, background) >= contrastRatio(PAPER, background) ? INK : PAPER;
}

export type ContrastPair = "textOnBackground" | "textOnSurface" | "accentOnBackground" | "timerOnSurface";

export interface ContrastWarning {
  pair: ContrastPair;
  ratio: number;
  min: number;
}

/** AA minimums: 4.5:1 for body text, 3:1 for large display text and UI parts (accent, timer bar). */
const CHECKS: { pair: ContrastPair; colors: (theme: Theme) => [string, string]; min: number }[] = [
  { pair: "textOnBackground", colors: (theme) => [theme.colors.text, theme.colors.background], min: 4.5 },
  { pair: "textOnSurface", colors: (theme) => [theme.colors.text, theme.colors.surface], min: 4.5 },
  { pair: "accentOnBackground", colors: (theme) => [theme.colors.accent, theme.colors.background], min: 3 },
  { pair: "timerOnSurface", colors: (theme) => [theme.colors.timer, theme.colors.surface], min: 3 },
];

/** The color pairs below WCAG AA. The builder warns; it never blocks saving. */
export function contrastWarnings(theme: Theme): ContrastWarning[] {
  return CHECKS.flatMap(({ pair, colors, min }) => {
    const ratio = contrastRatio(...colors(theme));
    return ratio < min ? [{ pair, ratio: Math.round(ratio * 100) / 100, min }] : [];
  });
}
