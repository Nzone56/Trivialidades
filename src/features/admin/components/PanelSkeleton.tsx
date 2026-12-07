import { ADMIN_COPY } from "../copy";

/** Mirrors `PanelHome` with the trivias list: same container, floating nav, header and list rows. */
export function PanelSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 pb-24 sm:px-8" aria-busy="true">
      <span className="sr-only">{ADMIN_COPY.panel.loading}</span>
      <div className="mt-3 h-13 animate-pulse rounded-full bg-card ring-1 ring-border" />
      <header className="flex flex-col gap-8 pt-6 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-5">
          <div className="h-7 w-36 animate-pulse rounded-full bg-muted" />
          <div className="h-24 w-72 max-w-full animate-pulse rounded-lg bg-muted sm:h-28 sm:w-md" />
        </div>
        <div className="h-14 w-full animate-pulse rounded-full bg-muted sm:w-52" />
      </header>
      <div className="flex flex-col gap-2">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-4 p-3 sm:gap-6 sm:p-4">
            <div className="size-16 shrink-0 animate-pulse rounded-md bg-muted sm:size-20" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-7 w-3/4 animate-pulse rounded-md bg-muted sm:h-9" />
              <div className="h-5 w-1/2 animate-pulse rounded-md bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
