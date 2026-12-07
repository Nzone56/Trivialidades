import { ADMIN_COPY } from "../copy";

/** Mirrors `PanelHome` with the trivias list: same container, header row and list rows. */
export function PanelSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6" aria-busy="true">
      <span className="sr-only">{ADMIN_COPY.panel.loading}</span>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-9 w-48 animate-pulse rounded-md bg-muted" />
          <div className="h-6 w-32 animate-pulse rounded-md bg-muted" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="h-11 w-full animate-pulse rounded-md bg-muted sm:w-32" />
          <div className="h-11 w-full animate-pulse rounded-md bg-muted sm:w-36" />
        </div>
      </header>
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((row) => (
          <div key={row} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </main>
  );
}
