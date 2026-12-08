import { TRIVIA_COPY } from "../../copy";

/** Mirrors `TriviaBuilder`: floating header bar (two rows below lg), display tabs and the General tab's fields. */
export function BuilderSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-4 pb-24 sm:px-8" aria-busy="true">
      <span className="sr-only">{TRIVIA_COPY.builder.loading}</span>
      <div className="mt-3 flex flex-col gap-2 rounded-xl bg-card p-2 ring-1 ring-border lg:flex-row lg:items-center">
        <div className="flex flex-1 items-center gap-2">
          <div className="size-11 animate-pulse rounded-full bg-muted" />
          <div className="h-7 flex-1 animate-pulse rounded-md bg-muted" />
          <div className="h-7 w-24 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="flex justify-end gap-2">
          <div className="h-11 w-28 animate-pulse rounded-full bg-muted" />
          <div className="h-11 w-24 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
      <div className="flex gap-8 border-b">
        <div className="mb-3 h-8 w-28 animate-pulse rounded-md bg-muted sm:h-10 sm:w-40" />
        <div className="mb-3 h-8 w-36 animate-pulse rounded-md bg-muted sm:h-10 sm:w-52" />
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5 lg:gap-12">
        <div className="flex flex-col gap-8 lg:col-span-3">
          {["h-14", "h-12", "h-24"].map((height) => (
            <div key={height} className="flex flex-col gap-2">
              <div className="h-5 w-24 animate-pulse rounded-md bg-muted" />
              <div className={`${height} animate-pulse rounded-md bg-muted`} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 lg:col-span-2">
          <div className="h-5 w-20 animate-pulse rounded-md bg-muted" />
          <div className="aspect-video w-full max-w-md animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
    </main>
  );
}
