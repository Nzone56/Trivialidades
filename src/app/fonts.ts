import {
  Bebas_Neue,
  Bricolage_Grotesque,
  DM_Sans,
  Fraunces,
  Geist,
  Geist_Mono,
  Nunito,
  Outfit,
  Pacifico,
  Playfair_Display,
  Righteous,
  Space_Grotesk,
  Syne,
} from "next/font/google";

// Visual identity: Bricolage Grotesque for the big display type, Geist for UI text, Geist Mono for timers and counts.
// Exposed as CSS variables and mapped to Tailwind's font-display / font-sans / font-mono in globals.css.
export const fontDisplay = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
export const fontSans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
export const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

// The fonts a trivia's theme may pick (features/trivia/lib/fonts.ts). Not preloaded: each downloads only when a page
// uses it. next/font needs every option to be a literal, hence one call per font with its options written out.
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-space-grotesk" });
const outfit = Outfit({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-outfit" });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-dm-sans" });
const nunito = Nunito({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-nunito" });
const syne = Syne({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-syne" });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-fraunces" });
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-trivia-playfair" });
const bebas = Bebas_Neue({ subsets: ["latin"], display: "swap", preload: false, weight: "400", variable: "--font-trivia-bebas" });
const righteous = Righteous({ subsets: ["latin"], display: "swap", preload: false, weight: "400", variable: "--font-trivia-righteous" });
const pacifico = Pacifico({ subsets: ["latin"], display: "swap", preload: false, weight: "400", variable: "--font-trivia-pacifico" });

/** Every font's CSS variable, for the root <html>. */
export const fontVariables = [fontDisplay, fontSans, fontMono, spaceGrotesk, outfit, dmSans, nunito, syne, fraunces, playfair, bebas, righteous, pacifico].map(
  (font) => font.variable
);
