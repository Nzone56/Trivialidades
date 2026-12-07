import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, sqliteView, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { user } from "./auth";
import { questionOptions, questions, trivias } from "./trivia";

/** One question of a play, in the order this player sees it (shuffled once, at start, when the trivia says so). */
export interface PlayLayoutItem {
  questionId: string;
  optionIds: string[];
}

/**
 * A player's run through a trivia. Written only by the scoring module (`features/play/server`), through Server Actions
 * that check the play belongs to the caller. Players read only their own plays; the leaderboard (#9) exposes names and
 * scores of ranked, finished plays, never user ids.
 */
export const plays = sqliteTable(
  "plays",
  {
    id: text("id").primaryKey(),
    triviaId: text("trivia_id")
      .notNull()
      .references(() => trivias.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // The player's name when they started (a later rename doesn't rewrite the board).
    displayName: text("display_name").notNull(),
    layout: text("layout", { mode: "json" }).$type<PlayLayoutItem[]>().notNull(),
    startedAt: integer("started_at").notNull(),
    finishedAt: integer("finished_at"),
    score: integer("score").notNull().default(0),
    correctCount: integer("correct_count").notNull().default(0),
    // Sum of the answers' server-measured time: the leaderboard's tie-break.
    totalMs: integer("total_ms").notNull().default(0),
    // The player's first play of this trivia. Only it can reach the leaderboard; replays show a score and nothing else.
    isRanked: integer("is_ranked", { mode: "boolean" }).notNull().default(false),
    // Closed unfinished after the resume window (`finished_at` set, score never totaled). Never on a leaderboard, and a
    // ranked play that was abandoned keeps the ranked slot, so walking away can't buy a second try at the board.
    abandoned: integer("abandoned", { mode: "boolean" }).notNull().default(false),
    // Hidden by the admin from every leaderboard (an offensive nickname, #9). The play itself stays.
    hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [
    index("plays_trivia_user_idx").on(table.triviaId, table.userId),
    // At most one ranked play per player and trivia, even under parallel starts.
    uniqueIndex("plays_ranked_unique")
      .on(table.triviaId, table.userId)
      .where(sql`${table.isRanked} = 1`),
    // At most one unfinished play per player and trivia: a second open play could reveal the answers of the first.
    uniqueIndex("plays_open_unique")
      .on(table.triviaId, table.userId)
      .where(sql`${table.finishedAt} IS NULL`),
  ]
);

/**
 * One row per question shown in a play: `shown_at` is the server time the options appeared, `answered_at` the server
 * time of the answer (null until then). A question is answered once: the update only matches a row still unanswered.
 */
export const playAnswers = sqliteTable(
  "play_answers",
  {
    playId: text("play_id")
      .notNull()
      .references(() => plays.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    shownAt: integer("shown_at").notNull(),
    answeredAt: integer("answered_at"),
    // Null: time up (or not answered yet).
    optionId: text("option_id").references(() => questionOptions.id, { onDelete: "set null" }),
    isCorrect: integer("is_correct", { mode: "boolean" }).notNull().default(false),
    elapsedMs: integer("elapsed_ms").notNull().default(0),
    points: integer("points").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.playId, table.questionId] })]
);

export type Play = typeof plays.$inferSelect;
export type PlayAnswer = typeof playAnswers.$inferSelect;

/**
 * Each trivia's leaderboard: ranked, finished plays that weren't abandoned or hidden, by score, then less total time.
 * Ties share a rank. Exposes names and scores, never user ids; `play_id` stays server-side (it marks "you" on the results
 * screen and lets the admin hide an entry). Read only through `features/leaderboard/server`.
 */
export const leaderboard = sqliteView("leaderboard", {
  playId: text("play_id").notNull(),
  triviaId: text("trivia_id").notNull(),
  displayName: text("display_name").notNull(),
  score: integer("score").notNull(),
  correctCount: integer("correct_count").notNull(),
  totalMs: integer("total_ms").notNull(),
  finishedAt: integer("finished_at").notNull(),
  rank: integer("rank").notNull(),
}).as(
  sql`SELECT id AS play_id, trivia_id, display_name, score, correct_count, total_ms, finished_at,
    RANK() OVER (PARTITION BY trivia_id ORDER BY score DESC, total_ms ASC) AS rank
    FROM plays
    WHERE is_ranked = 1 AND finished_at IS NOT NULL AND abandoned = 0 AND hidden = 0`
);

export type LeaderboardRow = typeof leaderboard.$inferSelect;
