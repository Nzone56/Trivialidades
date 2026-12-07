import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";

// Visual identity: Bricolage Grotesque for the big display type, Geist for UI text, Geist Mono for timers and counts.
// Exposed as CSS variables and mapped to Tailwind's font-display / font-sans / font-mono in globals.css.
export const fontDisplay = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
export const fontSans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
export const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
