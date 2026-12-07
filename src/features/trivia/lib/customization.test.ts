import { mediaUrl } from "@/features/media/lib/paths";

import { DEFAULT_ANSWER_COLORS, DEFAULT_INTRO, DEFAULT_SETTINGS, DEFAULT_THEME, PRESET_IDS, themeSchema, type Theme } from "../types/customization";

import { contrastRatio, contrastWarnings, hexToRgb, readableTextOn, relativeLuminance } from "./contrast";
import { customizationMediaPaths, defaultBackground, formatSeconds, optionLabel, perPositionColors, TRANSITION_SECONDS } from "./customization";
import { FONT_META, fontFamily } from "./fonts";
import { applyPreset, editTheme, PRESETS } from "./presets";
import { BUILTIN_SOUNDS, synthDuration } from "./sounds";
import { answerColor, backgroundVars, themeToCssVars } from "./themeToCssVars";

describe("contrast", () => {
  it("parses hex colors", () => {
    expect(hexToRgb("#cff846")).toEqual([207, 248, 70]);
  });

  it("computes WCAG luminance and ratios", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });

  it("picks dark text on light fills and white text on dark fills", () => {
    expect(readableTextOn("#cff846")).toBe("#0e0f07");
    expect(readableTextOn("#140f33")).toBe("#ffffff");
  });

  it("has no warnings for the default theme", () => {
    expect(contrastWarnings(DEFAULT_THEME)).toEqual([]);
  });

  it("warns about each pair below AA", () => {
    const theme = editTheme(DEFAULT_THEME, { colors: { ...DEFAULT_THEME.colors, text: "#222222", accent: "#111111", timer: "#1a1c12" } });
    const pairs = contrastWarnings(theme).map((warning) => warning.pair);
    expect(pairs).toEqual(["textOnBackground", "textOnSurface", "accentOnBackground", "timerOnSurface"]);
    expect(contrastWarnings(theme)[0]).toMatchObject({ min: 4.5 });
  });
});

describe("presets", () => {
  it.each(PRESET_IDS)("%s is a valid theme that passes AA", (id) => {
    const theme = applyPreset(id);
    expect(theme.preset).toBe(id);
    expect(themeSchema.parse(theme)).toEqual(theme);
    expect(contrastWarnings(theme)).toEqual([]);
  });

  it("returns a copy, so editing it never changes the preset", () => {
    const theme = applyPreset("neon");
    theme.colors.accent = "#000000";
    expect(PRESETS.neon.colors.accent).toBe("#ff3df2");
  });

  it("turns any edit into a custom theme", () => {
    expect(editTheme(applyPreset("fiesta"), { radius: 2 })).toMatchObject({ preset: "custom", radius: 2, headingFont: "righteous" });
  });
});

describe("fonts", () => {
  it("names a CSS variable for every font and falls back to the system font", () => {
    expect(fontFamily("bricolage")).toBe("var(--font-bricolage), ui-sans-serif, system-ui, sans-serif");
    expect(fontFamily("pacifico")).toContain("var(--font-trivia-pacifico)");
    expect(new Set(Object.values(FONT_META).map((meta) => meta.cssVar)).size).toBe(Object.keys(FONT_META).length);
  });
});

describe("customization helpers", () => {
  it("labels options by style", () => {
    expect([0, 1, 5].map((index) => optionLabel("letters", index))).toEqual(["A", "B", "F"]);
    expect(optionLabel("numbers", 2)).toBe("3");
    expect(optionLabel("shapes", 0)).toBe("▲");
    expect(optionLabel("shapes", 7)).toBe("◆");
    expect(optionLabel("none", 0)).toBe("");
  });

  it("orders transition speeds", () => {
    expect(TRANSITION_SECONDS.fast).toBeLessThan(TRANSITION_SECONDS.normal);
    expect(TRANSITION_SECONDS.normal).toBeLessThan(TRANSITION_SECONDS.slow);
  });

  it("builds a starting background from the theme colors", () => {
    const { colors } = DEFAULT_THEME;
    expect(defaultBackground("solid", colors)).toEqual({ kind: "solid" });
    expect(defaultBackground("gradient", colors)).toEqual({ kind: "gradient", from: colors.background, to: colors.surface, angle: 160 });
    expect(defaultBackground("pattern", colors)).toMatchObject({ kind: "pattern", color: colors.surface });
    expect(() => defaultBackground("image", colors)).toThrow();
  });

  it("pads per-position colors with the defaults", () => {
    expect(perPositionColors(["#111111"])).toEqual(["#111111", ...DEFAULT_ANSWER_COLORS.slice(1)]);
  });

  it("lists the media a customization uses, from its typed fields only", () => {
    expect(customizationMediaPaths(DEFAULT_THEME, DEFAULT_INTRO, DEFAULT_SETTINGS)).toEqual([]);
    const img = (n: number) => `images/00000000-0000-4000-8000-00000000000${n}.webp`;
    const mp3 = (n: number) => `audio/00000000-0000-4000-8000-00000000000${n}.mp3`;
    const paths = customizationMediaPaths(
      { ...DEFAULT_THEME, background: { kind: "image", imagePath: img(1), overlayColor: "#000000", overlayOpacity: 0.5 } },
      {
        ...DEFAULT_INTRO,
        title: img(9),
        images: [img(2), img(3)],
        music: { path: mp3(1), durationMs: 20_000 },
        background: { kind: "image", imagePath: img(4), overlayColor: "#000000", overlayOpacity: 0 },
      },
      {
        ...DEFAULT_SETTINGS,
        outro: { ...DEFAULT_SETTINGS.outro, imagePath: img(5) },
        sounds: { ...DEFAULT_SETTINGS.sounds, wrong: { enabled: true, volume: 1, source: { kind: "upload", path: mp3(2) } } },
      }
    );
    expect(paths.sort()).toEqual([img(1), img(4), img(2), img(3), mp3(1), img(5), mp3(2)].sort());
  });

  it("formats seconds", () => {
    expect(formatSeconds(30)).toBe("30 s");
    expect(formatSeconds(60)).toBe("1 min");
    expect(formatSeconds(90)).toBe("1 min 30 s");
  });
});

describe("themeToCssVars", () => {
  it("maps tokens to variables with readable text colors", () => {
    const vars = themeToCssVars({ ...DEFAULT_THEME, answerColors: { ...DEFAULT_THEME.answerColors, mode: "perPosition" } });
    expect(vars).toMatchObject({
      "--t-background": "#0e0f07",
      "--t-accent": "#cff846",
      "--t-accent-text": "#0e0f07",
      "--t-radius": "16px",
      "--t-radius-inner": "10px",
      "--t-font-heading": fontFamily("bricolage"),
      "--t-bg-image": "none",
    });
    for (let index = 1; index <= 6; index += 1) {
      expect(vars[`--t-answer-${index}`]).toBe(DEFAULT_ANSWER_COLORS[index - 1]);
      expect(vars[`--t-answer-text-${index}`]).toBe("#0e0f07");
    }
  });

  it("uses one shared answer color when the theme says so", () => {
    const theme: Theme = { ...DEFAULT_THEME, answerColors: { ...DEFAULT_THEME.answerColors, mode: "shared", shared: "#140f33" } };
    expect(answerColor(theme, 3)).toBe("#140f33");
    expect(themeToCssVars(theme)["--t-answer-text-4"]).toBe("#ffffff");
  });

  it("renders every background kind", () => {
    expect(backgroundVars({ kind: "gradient", from: "#000000", to: "#ffffff", angle: 90 }, "#111111")["--t-bg-image"]).toBe("linear-gradient(90deg, #000000, #ffffff)");
    const imagePath = "images/0f8fad5b-d9cb-469f-a165-70867728950e.webp";
    const image = backgroundVars({ kind: "image", imagePath, overlayColor: "#000000", overlayOpacity: 0.5 }, "#111111");
    expect(image["--t-bg-image"]).toBe(`linear-gradient(rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.5)), url("${mediaUrl(imagePath)}")`);
    for (const pattern of ["dots", "grid", "waves", "vinyl"] as const) {
      expect(backgroundVars({ kind: "pattern", pattern, color: "#222222", animated: false }, "#111111")["--t-bg-image"]).toContain("#222222");
    }
  });
});

describe("built-in sounds", () => {
  it("are short", () => {
    for (const spec of Object.values(BUILTIN_SOUNDS)) {
      expect(spec.notes.length).toBeGreaterThan(0);
      expect(synthDuration(spec)).toBeLessThanOrEqual(2);
    }
    expect(synthDuration(BUILTIN_SOUNDS.arpeggio)).toBeCloseTo(0.59);
  });
});
