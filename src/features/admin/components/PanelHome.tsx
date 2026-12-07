import { ADMIN_COPY } from "../copy";
import type { Admin } from "../server/auth";

import { SignOutButton } from "./SignOutButton";

export function PanelHome({ admin }: { admin: Admin }) {
  const copy = ADMIN_COPY.panel;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">{copy.title}</h1>
          <p className="text-muted-foreground">{copy.greeting(admin.name)}</p>
        </div>
        <SignOutButton />
      </header>
      <p className="flex min-h-32 items-center justify-center rounded-xl border border-dashed px-6 text-center text-muted-foreground">{copy.empty}</p>
    </main>
  );
}
