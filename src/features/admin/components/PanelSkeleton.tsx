import { ADMIN_COPY } from "../copy";

/** Mirrors `PanelHome`: same container, header row and content block. */
export function PanelSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-10" aria-busy="true">
      <span className="sr-only">{ADMIN_COPY.panel.loading}</span>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-9 w-48 animate-pulse rounded-md bg-muted" />
          <div className="h-6 w-32 animate-pulse rounded-md bg-muted" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-md bg-muted" />
      </header>
      <div className="min-h-32 animate-pulse rounded-xl bg-muted" />
    </main>
  );
}
