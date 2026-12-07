import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { requireAdmin } from "@/features/admin/server/auth";
import { TRIVIAS_CACHE_TAG } from "@/features/trivia/server/queries";
import { getDb } from "@/shared/lib/db/client";
import { leaderboard, plays, trivias } from "@/shared/lib/db/schema";

import type { AdminLeaderboardEntry, LeaderboardEntry, ResultsLeaderboard } from "../types/leaderboard";

import { leaderboardTag } from "./tags";

/** Rows on the trivia page. */
export const LEADERBOARD_TOP = 10;
/** Rows on the results screen ("the full leaderboard", bounded). */
export const RESULTS_LIMIT = 100;

const publicColumns = {
  rank: leaderboard.rank,
  displayName: leaderboard.displayName,
  score: leaderboard.score,
  correctCount: leaderboard.correctCount,
  totalMs: leaderboard.totalMs,
};

/** The view joined to its trivia, so a board is only ever read for a published trivia. */
function publishedBoard(triviaId: string) {
  return and(eq(leaderboard.triviaId, triviaId), eq(trivias.status, "published"));
}

/**
 * Public: the top of a published trivia's leaderboard (names and scores only). Cached per trivia; a new ranked play and
 * the admin's moderation refresh it with `updateTag(leaderboardTag(id))`, and unpublishing with the trivias tag.
 */
export async function getLeaderboard(triviaId: string, limit: number = LEADERBOARD_TOP): Promise<LeaderboardEntry[]> {
  "use cache";
  cacheTag(leaderboardTag(triviaId), TRIVIAS_CACHE_TAG);
  cacheLife("hours");

  return getDb()
    .select(publicColumns)
    .from(leaderboard)
    .innerJoin(trivias, eq(trivias.id, leaderboard.triviaId))
    .where(publishedBoard(triviaId))
    .orderBy(asc(leaderboard.rank), asc(leaderboard.finishedAt))
    .limit(limit);
}

/**
 * For the scoring module, right after a play: the board as it is now (uncached), with the player's own ranked entry
 * marked. Which row is theirs is decided here, on the server; the browser never gets play or user ids.
 */
export async function readResultsLeaderboard(triviaId: string, userId: string): Promise<ResultsLeaderboard> {
  const db = getDb();
  const [mine] = await db
    .select({ playId: plays.id })
    .from(plays)
    .where(and(eq(plays.triviaId, triviaId), eq(plays.userId, userId), eq(plays.isRanked, true)));
  const rows = await db
    .select({ ...publicColumns, playId: leaderboard.playId })
    .from(leaderboard)
    .innerJoin(trivias, eq(trivias.id, leaderboard.triviaId))
    .where(publishedBoard(triviaId))
    .orderBy(asc(leaderboard.rank), asc(leaderboard.finishedAt))
    .limit(RESULTS_LIMIT);
  const strip = ({ playId, ...entry }: (typeof rows)[number]) => ({ ...entry, isYou: playId === mine?.playId });

  const entries = rows.map(strip);
  if (!mine || entries.some((entry) => entry.isYou)) return { entries, you: null };
  const [own] = await db
    .select({ ...publicColumns, playId: leaderboard.playId })
    .from(leaderboard)
    .innerJoin(trivias, eq(trivias.id, leaderboard.triviaId))
    .where(and(publishedBoard(triviaId), eq(leaderboard.playId, mine.playId)));
  return { entries, you: own ? strip(own) : null };
}

/** Admin: every ranked, finished play of a trivia (hidden ones too), best first, for moderation. */
export async function listLeaderboardForAdmin(triviaId: string): Promise<AdminLeaderboardEntry[]> {
  await requireAdmin();
  const db = getDb();
  const [rows, ranks] = await Promise.all([
    db
      .select({
        playId: plays.id,
        displayName: plays.displayName,
        score: plays.score,
        correctCount: plays.correctCount,
        finishedAt: plays.finishedAt,
        hidden: plays.hidden,
      })
      .from(plays)
      .where(and(eq(plays.triviaId, triviaId), eq(plays.isRanked, true), eq(plays.abandoned, false)))
      .orderBy(desc(plays.score), asc(plays.totalMs)),
    db.select({ playId: leaderboard.playId, rank: leaderboard.rank }).from(leaderboard).where(eq(leaderboard.triviaId, triviaId)),
  ]);
  const rankOf = new Map(ranks.map((row) => [row.playId, row.rank]));
  return rows.flatMap((row) => (row.finishedAt === null ? [] : [{ ...row, finishedAt: row.finishedAt, rank: rankOf.get(row.playId) ?? null }]));
}
