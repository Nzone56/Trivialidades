import type { Settings } from "@/features/trivia/types/customization";

/**
 * Scoring rules, pure so the server (the only place real plays are scored) and the admin's preview share them.
 * Time always comes from the caller: the server passes its own clock, never a time the browser reported.
 */

/** Grace after the timer for the network: an answer that left the phone in time still counts. */
export const ANSWER_GRACE_MS = 1500;
/** Taken off the measured time before the speed bonus, so a round trip doesn't cost points. */
export const LATENCY_ALLOWANCE_MS = 300;
/** A correct answer at the very first instant earns this share of the question's points on top. */
export const SPEED_BONUS_SHARE = 0.5;

export interface QuestionRules {
  timerMs: number;
  points: number;
  speedBonus: boolean;
}

/** A question's timer and points: its own overrides, or the trivia's defaults. */
export function questionRules(
  question: { timerSeconds: number | null; points: number | null },
  settings: Pick<Settings, "timerSeconds" | "points" | "speedBonus">
): QuestionRules {
  return {
    timerMs: (question.timerSeconds ?? settings.timerSeconds) * 1000,
    points: question.points ?? settings.points,
    speedBonus: settings.speedBonus,
  };
}

/** True once an answer came too late to count (timer plus the network grace). */
export function isLate(elapsedMs: number, timerMs: number): boolean {
  return elapsedMs > timerMs + ANSWER_GRACE_MS;
}

/** Speed bonus for a correct answer after `elapsedMs`: the full share at once, none at the buzzer. */
export function speedBonus(elapsedMs: number, rules: QuestionRules): number {
  if (!rules.speedBonus) return 0;
  const effective = Math.min(rules.timerMs, Math.max(0, elapsedMs - LATENCY_ALLOWANCE_MS));
  return Math.round(rules.points * SPEED_BONUS_SHARE * (1 - effective / rules.timerMs));
}

export interface ScoredAnswer {
  isCorrect: boolean;
  /** Came after the timer (and grace): recorded as time up, whatever was picked. */
  timedOut: boolean;
  points: number;
  /** Server-measured time, capped at the timer. */
  elapsedMs: number;
}

/**
 * Scores one answer. `optionId` null is a time-up. A late answer is a time-up too, so a client that pauses its timer
 * gains nothing.
 */
export function scoreAnswer(optionId: string | null, correctOptionId: string | null, elapsedMs: number, rules: QuestionRules): ScoredAnswer {
  const clamped = Math.max(0, elapsedMs);
  const timedOut = optionId === null || isLate(clamped, rules.timerMs);
  const isCorrect = !timedOut && optionId === correctOptionId;
  return {
    isCorrect,
    timedOut,
    points: isCorrect ? rules.points + speedBonus(clamped, rules) : 0,
    elapsedMs: Math.min(clamped, rules.timerMs),
  };
}

export interface AnswerTotals {
  score: number;
  correctCount: number;
  totalMs: number;
}

/** A play's score, correct count and total time (the leaderboard's tie-break). */
export function totalAnswers(answers: readonly { points: number; isCorrect: boolean; elapsedMs: number }[]): AnswerTotals {
  return answers.reduce<AnswerTotals>(
    (totals, answer) => ({
      score: totals.score + answer.points,
      correctCount: totals.correctCount + (answer.isCorrect ? 1 : 0),
      totalMs: totals.totalMs + answer.elapsedMs,
    }),
    { score: 0, correctCount: 0, totalMs: 0 }
  );
}
