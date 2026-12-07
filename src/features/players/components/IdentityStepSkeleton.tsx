import { PLAYERS_COPY } from "../copy";

const block = "animate-pulse bg-muted motion-reduce:animate-none";

/** Mirrors the new-visitor step: Google button, divider, field with label and hint, submit. */
export function IdentityStepSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <span className="sr-only">{PLAYERS_COPY.identity.loading}</span>
      <div className={`h-14 w-full rounded-full ${block}`} />
      <div className="h-5" />
      <div className="flex flex-col gap-2">
        <div className={`h-5 w-20 rounded-xs ${block}`} />
        <div className={`h-14 w-full rounded-md ${block}`} />
        <div className={`h-5 w-40 rounded-xs ${block}`} />
      </div>
      <div className={`h-14 w-full rounded-full ${block}`} />
    </div>
  );
}
