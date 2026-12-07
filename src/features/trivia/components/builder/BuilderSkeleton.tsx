import { TRIVIA_COPY } from "../../copy";

/** Mirrors `TriviaBuilder`: sticky header (two rows), tab bar and the General tab's fields. */
export function BuilderSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pb-16 sm:px-6" aria-busy="true">
      <span className="sr-only">{TRIVIA_COPY.builder.loading}</span>
      <div className="-mx-4 flex flex-col gap-3 border-b px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="size-11 animate-pulse rounded-md bg-muted" />
          <div className="h-7 flex-1 animate-pulse rounded-md bg-muted" />
        </div>
        <div className="flex justify-end gap-2">
          <div className="h-11 w-28 animate-pulse rounded-md bg-muted" />
          <div className="h-11 w-24 animate-pulse rounded-md bg-muted" />
        </div>
      </div>
      <div className="h-11 animate-pulse rounded-lg bg-muted" />
      {[0, 1, 2].map((field) => (
        <div key={field} className="flex flex-col gap-2">
          <div className="h-5 w-24 animate-pulse rounded-md bg-muted" />
          <div className="h-11 animate-pulse rounded-md bg-muted" />
        </div>
      ))}
    </main>
  );
}
