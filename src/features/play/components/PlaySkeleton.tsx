import { PLAYERS_COPY } from "@/features/players/copy";

const block = "animate-pulse bg-muted motion-reduce:animate-none";

/** Mirrors the identity step the play page opens with: eyebrow, title, lead and the step's card. */
export function PlaySkeleton() {
  return (
    <main className="flex w-full flex-1 items-center justify-center px-4 py-10 sm:px-8" aria-busy="true">
      <span className="sr-only">{PLAYERS_COPY.identity.loading}</span>
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className={`h-7 w-32 rounded-full ${block}`} />
        <div className={`h-20 w-full rounded-lg ${block}`} />
        <div className={`h-7 w-3/4 rounded-xs ${block}`} />
        <div className={`h-80 w-full rounded-xl ${block}`} />
      </div>
    </main>
  );
}
