"use client";

import { useOptimistic, useTransition } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { PillButton } from "@/shared/components/brand/button/PillButton";
import { Tag } from "@/shared/components/brand/tag/Tag";
import { cn } from "@/shared/lib/utils";

import { LEADERBOARD_COPY } from "../copy";
import { setEntryHidden } from "../server/actions";
import type { AdminLeaderboardEntry } from "../types/leaderboard";

const copy = LEADERBOARD_COPY.admin;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

/** The admin's view of a trivia's ranked plays: hide an entry from every public board, or show it again. */
export function RankingModeration({ entries }: { entries: AdminLeaderboardEntry[] }) {
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(entries, (current, change: { playId: string; hidden: boolean }) =>
    current.map((entry) => (entry.playId === change.playId ? { ...entry, hidden: change.hidden } : entry))
  );

  function toggle(entry: AdminLeaderboardEntry) {
    const hidden = !entry.hidden;
    startTransition(async () => {
      setOptimistic({ playId: entry.playId, hidden });
      const result = await setEntryHidden({ playId: entry.playId, hidden });
      if (result.ok) toast.success(hidden ? copy.hiddenToast : copy.shownToast);
      else toast.error(result.error);
    });
  }

  if (optimistic.length === 0) return <p className="text-muted-foreground">{copy.empty}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {optimistic.map((entry) => (
        <li key={entry.playId} className={cn("flex min-h-16 items-center gap-3 rounded-lg bg-card px-3 py-2 ring-1 ring-border", entry.hidden && "opacity-70")}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-sm font-bold tabular-nums">
            {entry.hidden || entry.rank === null ? "–" : entry.rank}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <span className={cn("truncate font-medium", entry.hidden && "line-through")}>{entry.displayName}</span>
              {entry.hidden && <Tag variant="warning">{copy.hidden}</Tag>}
            </span>
            <span className="text-xs text-muted-foreground">
              {entry.score.toLocaleString("es-CO")} · {LEADERBOARD_COPY.correct(entry.correctCount)} · {copy.finishedAt(dateFormat.format(entry.finishedAt))}
            </span>
          </div>
          <PillButton
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            aria-label={entry.hidden ? copy.showLabel(entry.displayName) : copy.hideLabel(entry.displayName)}
            onClick={() => toggle(entry)}
          >
            {entry.hidden ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
            <span className="hidden sm:inline">{entry.hidden ? copy.show : copy.hide}</span>
          </PillButton>
        </li>
      ))}
    </ol>
  );
}
