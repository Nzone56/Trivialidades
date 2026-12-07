import type { Metadata, Viewport } from "next";

import { cn } from "@/shared/lib/utils";

import { fontDisplay, fontMono, fontSans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trivialidades",
  description: "Trivias musicales: escucha, adivina y compite por el primer lugar.",
};

export const viewport: Viewport = {
  themeColor: "#0e0f07",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={cn("dark h-full antialiased", fontDisplay.variable, fontSans.variable, fontMono.variable)}>
      <body className="flex min-h-full flex-col">
        {/* Motion hides content until GSAP reveals it; without JavaScript it must stay visible. */}
        <noscript>
          <style>{"[data-motion]{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
