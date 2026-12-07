import { DEFAULT_THEME, type PresetId, type Theme } from "../types/customization";

type PresetTheme = Omit<Theme, "preset">;

/** Starting points for a theme. Every token stays editable afterwards (the theme then becomes `custom`). */
export const PRESETS: Record<PresetId, PresetTheme> = {
  // The brand look: dark ink, lime accent, big grotesk.
  vinilo: { ...DEFAULT_THEME },
  neon: {
    headingFont: "syne",
    bodyFont: "spaceGrotesk",
    colors: {
      background: "#07051a",
      surface: "#140f33",
      text: "#f2f0ff",
      accent: "#ff3df2",
      correct: "#3dffb0",
      wrong: "#ff4d6d",
      timer: "#3de8ff",
      timerWarning: "#ff3df2",
    },
    answerColors: { mode: "perPosition", shared: "#140f33", perPosition: ["#ff3df2", "#3de8ff", "#fff23d", "#3dffb0", "#a259ff", "#ff8a3d"] },
    background: { kind: "pattern", pattern: "grid", color: "#2a1f66", animated: true },
    radius: 6,
    answerLayout: "grid",
    optionLabels: "shapes",
  },
  fiesta: {
    headingFont: "righteous",
    bodyFont: "nunito",
    colors: {
      background: "#ff5a36",
      surface: "#fff4e0",
      text: "#2b0f06",
      accent: "#2b0f06",
      correct: "#0f7a3d",
      wrong: "#b3121f",
      timer: "#2b0f06",
      timerWarning: "#b3121f",
    },
    answerColors: { mode: "perPosition", shared: "#fff4e0", perPosition: ["#ffd23f", "#3fc1ff", "#7cf07c", "#ff9be0", "#fff4e0", "#c9a2ff"] },
    background: { kind: "gradient", from: "#ff5a36", to: "#ff2e88", angle: 160 },
    radius: 28,
    answerLayout: "grid",
    optionLabels: "letters",
  },
  clasico: {
    headingFont: "playfair",
    bodyFont: "dmSans",
    colors: {
      background: "#f6f1e7",
      surface: "#ffffff",
      text: "#1f1b16",
      accent: "#8c2f1b",
      correct: "#1f6b3a",
      wrong: "#a3261b",
      timer: "#8c2f1b",
      timerWarning: "#c76b12",
    },
    answerColors: { mode: "shared", shared: "#ffffff", perPosition: ["#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff"] },
    background: { kind: "solid" },
    radius: 4,
    answerLayout: "list",
    optionLabels: "numbers",
  },
};

/** A full theme from a preset. */
export function applyPreset(id: PresetId): Theme {
  return structuredClone({ ...PRESETS[id], preset: id });
}

/** Applies an edit to the theme; any edit turns it into a `custom` theme (the preset was only the start). */
export function editTheme(theme: Theme, patch: Partial<Omit<Theme, "preset">>): Theme {
  return { ...theme, ...patch, preset: "custom" };
}
