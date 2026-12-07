import type { ReactNode } from "react";
import Link from "next/link";

import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Tag } from "@/shared/components/brand/tag/Tag";
import { SplitReveal } from "@/shared/components/motion/SplitReveal";

import { ADMIN_COPY } from "../copy";
import type { Admin } from "../server/auth";

import { SignOutButton } from "./SignOutButton";

interface PanelHomeProps {
  admin: Admin;
  /** Extra header actions, e.g. "Crear trivia". */
  actions?: ReactNode;
  children: ReactNode;
}

/** The panel's home shell: floating nav, display title with the greeting, and the page's content (the trivias list). */
export function PanelHome({ admin, actions, children }: PanelHomeProps) {
  const copy = ADMIN_COPY.panel;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 pb-24 sm:px-8">
      <nav className="sticky top-3 z-20 mt-3 flex items-center justify-between gap-3 rounded-full bg-card/85 py-1 pr-1 pl-5 ring-1 ring-border backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight transition-colors duration-300 hover:text-primary">
          <Equalizer bars={3} className="h-4 text-primary" />
          {ADMIN_COPY.brand}
        </Link>
        <SignOutButton />
      </nav>

      <header className="flex flex-col gap-8 pt-6 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-5">
          <Tag>{copy.greeting(admin.name)}</Tag>
          <SplitReveal as="h1" className="font-display text-headline font-extrabold">
            {copy.title}
          </SplitReveal>
        </div>
        {actions && <div className="flex flex-col gap-2 sm:flex-row">{actions}</div>}
      </header>
      {children}
    </main>
  );
}
