import { cva } from "class-variance-authority";

import { cn } from "@/shared/lib/utils";

import { LEADERBOARD_COPY } from "../copy";
import type { LeaderboardEntry } from "../types/leaderboard";

type Entry = LeaderboardEntry & { isYou?: boolean };

/** `themed`: inside a play, in the trivia's own colors. `brand`: on the site's pages, in the brand tokens. */
type Variant = "themed" | "brand";

const rowVariants = cva("flex min-h-12 items-center gap-3 px-3 py-2", {
  variants: {
    variant: {
      themed: "rounded-(--t-radius-inner) bg-(--t-surface)",
      brand: "rounded-md bg-muted",
    },
    isYou: { true: "ring-2 ring-inset", false: "" },
  },
  compoundVariants: [
    { variant: "themed", isYou: true, className: "ring-(--t-accent)" },
    { variant: "brand", isYou: true, className: "ring-primary" },
  ],
  defaultVariants: { variant: "brand", isYou: false },
});

const medalVariants = cva("flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-bold tabular-nums", {
  variants: {
    variant: {
      themed: "bg-(--t-bg-color) text-(--t-text)",
      brand: "bg-background text-foreground",
    },
    podium: { true: "", false: "" },
  },
  compoundVariants: [
    { variant: "themed", podium: true, className: "bg-(--t-accent) text-(--t-accent-text)" },
    { variant: "brand", podium: true, className: "bg-primary text-primary-foreground" },
  ],
  defaultVariants: { variant: "brand", podium: false },
});

function Row({ entry, variant }: { entry: Entry; variant: Variant }) {
  const isYou = entry.isYou === true;
  return (
    <li className={rowVariants({ variant, isYou })} aria-current={isYou ? "true" : undefined}>
      <span className={medalVariants({ variant, podium: entry.rank <= 3 })}>
        <span className="sr-only">{LEADERBOARD_COPY.rank} </span>
        {entry.rank}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{entry.displayName}</span>
          {isYou && (
            <span
              className={cn(
                "shrink-0 rounded-full px-2 text-xs font-semibold",
                variant === "themed" ? "bg-(--t-accent) text-(--t-accent-text)" : "bg-primary text-primary-foreground"
              )}
            >
              {LEADERBOARD_COPY.you}
            </span>
          )}
        </span>
        <span className={cn("text-xs", variant === "themed" ? "text-(--t-text-muted)" : "text-muted-foreground")}>{LEADERBOARD_COPY.correct(entry.correctCount)}</span>
      </span>
      <span className="shrink-0 font-mono font-semibold tabular-nums">
        {entry.score.toLocaleString("es-CO")}
        <span className="sr-only"> {LEADERBOARD_COPY.score}</span>
      </span>
    </li>
  );
}

interface LeaderboardListProps {
  entries: Entry[];
  /** The player's own entry when it falls below `entries`, shown after a gap. */
  you?: Entry | null;
  variant?: Variant;
  /** Accessible name of the list. */
  label?: string;
  className?: string;
}

/** A ranked list of names and scores; the player's own row is marked. Server-compatible. */
export function LeaderboardList({ entries, you, variant = "brand", label = LEADERBOARD_COPY.title, className }: LeaderboardListProps) {
  const muted = variant === "themed" ? "text-(--t-text-muted)" : "text-muted-foreground";
  if (entries.length === 0 && !you) return <p className={cn("text-sm text-pretty", muted, className)}>{LEADERBOARD_COPY.empty}</p>;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ol aria-label={label} className="flex flex-col gap-2">
        {entries.map((entry, index) => (
          <Row key={`${entry.rank}-${index}`} entry={entry} variant={variant} />
        ))}
      </ol>
      {you && (
        <>
          <span aria-hidden="true" className={cn("text-center leading-none", muted)}>
            ⋮
          </span>
          <ol aria-label={LEADERBOARD_COPY.yourRank(you.rank)} className="flex flex-col gap-2">
            <Row entry={you} variant={variant} />
          </ol>
        </>
      )}
    </div>
  );
}
