import type { ReactNode } from "react";

import { ADMIN_COPY } from "../copy";
import type { Admin } from "../server/auth";

import { SignOutButton } from "./SignOutButton";

interface PanelHomeProps {
  admin: Admin;
  /** Extra header actions, e.g. "Crear trivia". */
  actions?: ReactNode;
  children: ReactNode;
}

/** The panel's home shell: title, greeting, sign-out and the page's content (the trivias list). */
export function PanelHome({ admin, actions, children }: PanelHomeProps) {
  const copy = ADMIN_COPY.panel;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">{copy.title}</h1>
          <p className="text-muted-foreground">{copy.greeting(admin.name)}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {actions}
          <SignOutButton />
        </div>
      </header>
      {children}
    </main>
  );
}
