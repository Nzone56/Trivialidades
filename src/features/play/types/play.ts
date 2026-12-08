import { z } from "zod";

import type { ResultsLeaderboard } from "@/features/leaderboard/types/leaderboard";
import type { PublicQuestion } from "@/features/trivia/server/queries";

/** Server Action inputs. The browser only ever sends ids: never a time, a score or an answer key. */
export const startPlaySchema = z.object({ triviaId: z.uuid() });
export const showQuestionSchema = z.object({ playId: z.uuid(), questionId: z.uuid() });
export const answerQuestionSchema = z.object({ playId: z.uuid(), questionId: z.uuid(), optionId: z.uuid().nullable() });
export const finishPlaySchema = z.object({ playId: z.uuid() });

/**
 * What the player learns after answering. With reveal mode `end`, correctness, points and the right option stay
 * undefined until the results.
 */
export interface AnswerOutcome {
  questionId: string;
  optionId: string | null;
  timedOut: boolean;
  isCorrect?: boolean;
  points?: number;
  correctOptionId?: string | null;
}

/** A play as `startPlay` returns it: new, or resumed after a reload. */
export interface StartedPlay {
  playId: string;
  /** In this play's order (shuffled once at start when the trivia says so), without the answer key. */
  questions: PublicQuestion[];
  /** Questions already answered, in order. Empty for a new play. */
  answered: AnswerOutcome[];
  /** A question whose options were already shown and isn't answered yet: its timer keeps running from `elapsedMs`. */
  current: { questionId: string; elapsedMs: number } | null;
  /** Running score so far (0 when the trivia reveals only at the end). */
  score: number;
  isRanked: boolean;
}

export interface ReviewItem {
  questionId: string;
  optionId: string | null;
  correctOptionId: string | null;
  isCorrect: boolean;
  points: number;
}

export interface PlayResult {
  score: number;
  correctCount: number;
  questionCount: number;
  totalMs: number;
  /** False for a replay: the player's ranked score stays their first play's. */
  isRanked: boolean;
  review: ReviewItem[];
  /** The trivia's leaderboard after this play, the player's ranked entry marked. Null in the admin's preview. */
  leaderboard: ResultsLeaderboard | null;
}

export type PlayActionResult<T> = ({ ok: true } & T) | { ok: false; error: string };
