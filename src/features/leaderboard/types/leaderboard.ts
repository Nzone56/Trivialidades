import { z } from "zod";

/** One row of a public leaderboard: a name and a score, never who the player is. */
export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  score: number;
  correctCount: number;
  totalMs: number;
}

/** A leaderboard row on the player's own results screen. */
export interface ResultsEntry extends LeaderboardEntry {
  isYou: boolean;
}

/** The board after a play: the top of it, plus the player's ranked entry when it falls below the top. */
export interface ResultsLeaderboard {
  entries: ResultsEntry[];
  /** The player's ranked entry, when it isn't among `entries` (or null when they have none on the board). */
  you: ResultsEntry | null;
}

/** One ranked play as the admin moderates it (hidden ones included). */
export interface AdminLeaderboardEntry {
  playId: string;
  displayName: string;
  score: number;
  correctCount: number;
  finishedAt: number;
  hidden: boolean;
  /** Rank on the public board; null while hidden. */
  rank: number | null;
}

export const setEntryHiddenSchema = z.object({ playId: z.uuid(), hidden: z.boolean() });

export type ModerationResult = { ok: true } | { ok: false; error: string };
