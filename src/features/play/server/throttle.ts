import "server-only";

import { registerAttempt } from "@/features/admin/server/throttle";

/**
 * Per player: 20 new plays / 15 min. Starting a play is the only play action that creates rows without a bound:
 * showing and answering write at most one row per question of a play the player owns.
 */
export const MAX_PLAY_STARTS = 20;

/** Records one new play for the player (shares the attempts table, under `play:` keys) and says whether it may proceed. */
export async function registerPlayStart(userId: string, now = Date.now()): Promise<boolean> {
  return registerAttempt(`play:${userId}`, now, MAX_PLAY_STARTS);
}

/** An unfinished play younger than this resumes instead of starting over (a reload, a phone call). */
export const RESUME_WINDOW_MS = 6 * 60 * 60 * 1000;
