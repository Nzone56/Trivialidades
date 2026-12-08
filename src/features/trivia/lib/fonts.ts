import type { FontId } from "../types/customization";

/**
 * The curated fonts, by id. `app/fonts.ts` declares each with next/font under the CSS variable named here (the two
 * brand fonts reuse the site's own variables; the rest use `preload: false`, so they download only when a theme uses
 * them), and the root layout puts every variable on <html>.
 */
export const FONT_META: Record<FontId, { label: string; cssVar: `--font-${string}` }> = {
  bricolage: { label: "Bricolage Grotesque", cssVar: "--font-bricolage" },
  geist: { label: "Geist", cssVar: "--font-geist" },
  spaceGrotesk: { label: "Space Grotesk", cssVar: "--font-trivia-space-grotesk" },
  outfit: { label: "Outfit", cssVar: "--font-trivia-outfit" },
  dmSans: { label: "DM Sans", cssVar: "--font-trivia-dm-sans" },
  nunito: { label: "Nunito", cssVar: "--font-trivia-nunito" },
  syne: { label: "Syne", cssVar: "--font-trivia-syne" },
  fraunces: { label: "Fraunces", cssVar: "--font-trivia-fraunces" },
  playfair: { label: "Playfair Display", cssVar: "--font-trivia-playfair" },
  bebas: { label: "Bebas Neue", cssVar: "--font-trivia-bebas" },
  righteous: { label: "Righteous", cssVar: "--font-trivia-righteous" },
  pacifico: { label: "Pacifico", cssVar: "--font-trivia-pacifico" },
};

/** The CSS `font-family` value for a curated font, with a system fallback while it loads. */
export function fontFamily(id: FontId): string {
  return `var(${FONT_META[id].cssVar}), ui-sans-serif, system-ui, sans-serif`;
}
