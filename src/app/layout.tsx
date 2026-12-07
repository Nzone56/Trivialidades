import type { Metadata } from "next";

import { cn } from "@/shared/lib/utils";

import { fontSans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trivialidades",
  description: "Trivias musicales: escucha, adivina y compite por el primer lugar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={cn("h-full antialiased", fontSans.variable)}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
