"use server";

import { randomUUID } from "node:crypto";

import { and, eq, isNull, lte } from "drizzle-orm";
import { updateTag } from "next/cache";

import { readResultsLeaderboard } from "@/features/leaderboard/server/queries";
import { leaderboardTag } from "@/features/leaderboard/server/tags";
import { getPlayer } from "@/features/players/server/identity";
import { loadPublishedTriviaById, type PublicQuestion, type PublicTrivia } from "@/features/trivia/server/queries";
import { getDb } from "@/shared/lib/db/client";
import { playAnswers, plays, type Play, type PlayAnswer } from "@/shared/lib/db/schema";

import { PLAY_COPY } from "../copy";
import { applyLayout, buildLayout } from "../lib/layout";
import { questionRules, scoreAnswer, totalAnswers } from "../lib/scoring";
import {
  answerQuestionSchema,
  finishPlaySchema,
  showQuestionSchema,
  startPlaySchema,
  type AnswerOutcome,
  type PlayActionResult,
  type PlayResult,
  type StartedPlay,
} from "../types/play";

import { readCorrectOptions } from "./answerKey";
import { registerPlayStart, RESUME_WINDOW_MS } from "./throttle";

/*
 * Play actions: the scoring module. Every action re-reads the player's session, works only on a play that belongs to
 * them, and takes every time from the server clock. The browser sends ids only (CLAUDE.md §3, §4).
 */

const { errors } = PLAY_COPY;
const fail = (error: string = errors.generic) => ({ ok: false as const, error });

interface PlayContext {
  play: Play;
  trivia: PublicTrivia;
  /** The play's questions as they exist now, in the play's order. */
  questions: PublicQuestion[];
}

function isStale(play: Pick<Play, "startedAt">, now: number): boolean {
  return play.startedAt <= now - RESUME_WINDOW_MS;
}

/** The caller's own play with its (still published) trivia, or null. Someone else's play looks the same as none. */
async function loadOwnPlay(playId: string, userId: string): Promise<PlayContext | null> {
  const [play] = await getDb()
    .select()
    .from(plays)
    .where(and(eq(plays.id, playId), eq(plays.userId, userId)));
  // An unfinished play past the resume window is over: it takes no more answers (`startPlay` closes it as abandoned).
  if (!play || (play.finishedAt === null && isStale(play, Date.now()))) return null;
  const trivia = await loadPublishedTriviaById(play.triviaId);
  if (!trivia) return null;
  return { play, trivia, questions: applyLayout(trivia.questions, play.layout) };
}

async function answersOf(playId: string): Promise<PlayAnswer[]> {
  return getDb().select().from(playAnswers).where(eq(playAnswers.playId, playId));
}

/** What the player may know about an answered question: correctness only when the trivia reveals after each one. */
function outcomeOf(answer: PlayAnswer, revealEach: boolean, correctOptionId: string | null, timedOut: boolean): AnswerOutcome {
  const base = { questionId: answer.questionId, optionId: answer.optionId, timedOut };
  return revealEach ? { ...base, isCorrect: answer.isCorrect, points: answer.points, correctOptionId } : base;
}

async function describePlay({ play, trivia, questions }: PlayContext, now: number): Promise<StartedPlay> {
  const rows = await answersOf(play.id);
  const byQuestion = new Map(rows.map((row) => [row.questionId, row]));
  const revealEach = trivia.settings.revealMode === "each";
  const answeredRows = questions.flatMap((question) => {
    const row = byQuestion.get(question.id);
    return row?.answeredAt != null ? [row] : [];
  });
  const key = revealEach ? await readCorrectOptions(answeredRows.map((row) => row.questionId)) : new Map<string, string>();
  const open = questions.map((question) => byQuestion.get(question.id)).find((row) => row !== undefined && row.answeredAt === null);

  return {
    playId: play.id,
    questions,
    answered: answeredRows.map((row) => outcomeOf(row, revealEach, key.get(row.questionId) ?? null, row.optionId === null)),
    current: open ? { questionId: open.questionId, elapsedMs: Math.max(0, now - open.shownAt) } : null,
    score: revealEach ? totalAnswers(answeredRows).score : 0,
    isRanked: play.isRanked,
  };
}

async function insertPlay(values: typeof plays.$inferInsert): Promise<boolean> {
  try {
    await getDb().insert(plays).values(values);
    return true;
  } catch {
    return false;
  }
}

/**
 * Starts a play of a published trivia, or resumes the player's unfinished one (same order, same clock). A new play is
 * ranked only when it is the player's first of this trivia; a unique index keeps that true under parallel starts.
 */
export async function startPlay(input: unknown): Promise<PlayActionResult<{ play: StartedPlay }>> {
  const parsed = startPlaySchema.safeParse(input);
  if (!parsed.success) return fail();

  try {
    const player = await getPlayer();
    if (!player) return fail();
    const trivia = await loadPublishedTriviaById(parsed.data.triviaId);
    if (!trivia || trivia.questions.length === 0) return fail(errors.notAvailable);

    const db = getDb();
    const now = Date.now();
    const mine = and(eq(plays.triviaId, trivia.id), eq(plays.userId, player.id));
    const resumeOpen = async () => {
      const [open] = await db
        .select()
        .from(plays)
        .where(and(mine, isNull(plays.finishedAt)))
        .limit(1);
      return open ? { ok: true as const, play: await describePlay({ play: open, trivia, questions: applyLayout(trivia.questions, open.layout) }, now) } : null;
    };

    // A play left unfinished past the window is closed as abandoned (it keeps its ranked slot, if it had it).
    await db
      .update(plays)
      .set({ finishedAt: now, abandoned: true })
      .where(and(mine, isNull(plays.finishedAt), lte(plays.startedAt, now - RESUME_WINDOW_MS)));
    const resumed = await resumeOpen();
    if (resumed) return resumed;

    if (!(await registerPlayStart(player.id, now))) return fail(errors.tooMany);

    const [earlier] = await db.select({ id: plays.id }).from(plays).where(mine).limit(1);
    const layout = buildLayout(trivia.questions, trivia.settings);
    const values = { id: randomUUID(), triviaId: trivia.id, userId: player.id, displayName: player.name, layout, startedAt: now };
    // One open play per player and trivia (unique index): when a parallel start got there first, both resume that one.
    // Otherwise a lost race for the ranked slot makes this play a replay.
    let isRanked = false;
    if (!earlier) isRanked = await insertPlay({ ...values, isRanked: true });
    if (!isRanked && !(await insertPlay({ ...values, isRanked: false }))) return (await resumeOpen()) ?? fail();

    return {
      ok: true,
      play: { playId: values.id, questions: applyLayout(trivia.questions, layout), answered: [], current: null, score: 0, isRanked },
    };
  } catch {
    return fail();
  }
}

/**
 * The options of a question just appeared: records the server time its timer started. Only the play's next unanswered
 * question can be shown, once; calling again (after a reload) keeps the first time and returns how long it has run.
 */
export async function showQuestion(input: unknown): Promise<PlayActionResult<{ elapsedMs: number }>> {
  const parsed = showQuestionSchema.safeParse(input);
  if (!parsed.success) return fail();

  try {
    const player = await getPlayer();
    if (!player) return fail();
    const context = await loadOwnPlay(parsed.data.playId, player.id);
    if (!context || context.play.finishedAt !== null) return fail();

    const index = context.questions.findIndex((question) => question.id === parsed.data.questionId);
    if (index === -1) return fail();
    const rows = await answersOf(context.play.id);
    const answered = new Set(rows.filter((row) => row.answeredAt !== null).map((row) => row.questionId));
    // Every earlier question must be answered: one running timer at a time.
    if (context.questions.slice(0, index).some((question) => !answered.has(question.id))) return fail();

    const now = Date.now();
    const db = getDb();
    await db.insert(playAnswers).values({ playId: context.play.id, questionId: parsed.data.questionId, shownAt: now }).onConflictDoNothing();
    const [row] = await db
      .select({ shownAt: playAnswers.shownAt })
      .from(playAnswers)
      .where(and(eq(playAnswers.playId, context.play.id), eq(playAnswers.questionId, parsed.data.questionId)));
    if (!row) return fail();
    return { ok: true, elapsedMs: Math.max(0, now - row.shownAt) };
  } catch {
    return fail();
  }
}

/**
 * Records the answer to a shown question (`optionId` null = time up) with the server time, scores it against the
 * answer key, and says what the trivia lets the player know now. A question is answered once.
 */
export async function answerQuestion(input: unknown): Promise<PlayActionResult<{ outcome: AnswerOutcome }>> {
  const parsed = answerQuestionSchema.safeParse(input);
  if (!parsed.success) return fail();
  const { playId, questionId, optionId } = parsed.data;

  try {
    const player = await getPlayer();
    if (!player) return fail();
    const context = await loadOwnPlay(playId, player.id);
    if (!context || context.play.finishedAt !== null) return fail();

    const question = context.questions.find((candidate) => candidate.id === questionId);
    if (!question) return fail();
    if (optionId !== null && !question.options.some((option) => option.id === optionId)) return fail();

    const db = getDb();
    const where = and(eq(playAnswers.playId, playId), eq(playAnswers.questionId, questionId));
    const [shown] = await db.select({ shownAt: playAnswers.shownAt, answeredAt: playAnswers.answeredAt }).from(playAnswers).where(where);
    if (!shown || shown.answeredAt !== null) return fail();

    const now = Date.now();
    const correctOptionId = (await readCorrectOptions([questionId])).get(questionId) ?? null;
    const scored = scoreAnswer(optionId, correctOptionId, now - shown.shownAt, questionRules(question, context.trivia.settings));
    const recordedOption = scored.timedOut ? null : optionId;
    const [updated] = await db
      .update(playAnswers)
      .set({ answeredAt: now, optionId: recordedOption, isCorrect: scored.isCorrect, elapsedMs: scored.elapsedMs, points: scored.points })
      .where(and(where, isNull(playAnswers.answeredAt)))
      .returning();
    // Another request answered it first.
    if (!updated) return fail();

    return { ok: true, outcome: outcomeOf(updated, context.trivia.settings.revealMode === "each", correctOptionId, scored.timedOut) };
  } catch {
    return fail();
  }
}

async function resultOf(play: Play, answerRows: PlayAnswer[], questionCount: number): Promise<PlayResult> {
  const [key, board] = await Promise.all([readCorrectOptions(answerRows.map((row) => row.questionId)), readResultsLeaderboard(play.triviaId, play.userId)]);
  return {
    score: play.score,
    correctCount: play.correctCount,
    questionCount,
    totalMs: play.totalMs,
    isRanked: play.isRanked,
    review: answerRows.map((row) => ({
      questionId: row.questionId,
      optionId: row.optionId,
      correctOptionId: key.get(row.questionId) ?? null,
      isCorrect: row.isCorrect,
      points: row.points,
    })),
    leaderboard: board,
  };
}

/**
 * Closes a play once every question is answered: totals the score from the recorded answers (never from the browser)
 * and returns the review, answer key included. Calling it again returns the same result.
 */
export async function finishPlay(input: unknown): Promise<PlayActionResult<{ result: PlayResult }>> {
  const parsed = finishPlaySchema.safeParse(input);
  if (!parsed.success) return fail();

  try {
    const player = await getPlayer();
    if (!player) return fail();
    const context = await loadOwnPlay(parsed.data.playId, player.id);
    if (!context) return fail();
    const { play, questions } = context;

    const rows = await answersOf(play.id);
    const byQuestion = new Map(rows.map((row) => [row.questionId, row]));
    const ordered = questions.flatMap((question) => byQuestion.get(question.id) ?? []);
    if (play.finishedAt !== null) return { ok: true, result: await resultOf(play, ordered, questions.length) };
    if (ordered.length < questions.length || ordered.some((row) => row.answeredAt === null)) return fail();

    const totals = totalAnswers(ordered);
    const [finished] = await getDb()
      .update(plays)
      .set({ finishedAt: Date.now(), ...totals })
      .where(and(eq(plays.id, play.id), isNull(plays.finishedAt)))
      .returning();
    const [current] = finished ? [finished] : await getDb().select().from(plays).where(eq(plays.id, play.id));
    if (!current) return fail();
    // A new ranked score changes the board: refresh the trivia page's top right away.
    if (finished?.isRanked) updateTag(leaderboardTag(finished.triviaId));
    return { ok: true, result: await resultOf(current, ordered, questions.length) };
  } catch {
    return fail();
  }
}
