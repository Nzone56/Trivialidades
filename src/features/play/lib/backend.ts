import type { PublicTrivia } from "@/features/trivia/server/queries";

import type { AnswerOutcome, PlayActionResult, PlayResult, StartedPlay } from "../types/play";

import { applyLayout, buildLayout } from "./layout";
import { questionRules, scoreAnswer, totalAnswers } from "./scoring";

/** What the play screen needs from whoever keeps score: the server for real plays, the browser for the admin's preview. */
export interface PlayBackend {
  start(): Promise<PlayActionResult<{ play: StartedPlay }>>;
  show(playId: string, questionId: string): Promise<PlayActionResult<{ elapsedMs: number }>>;
  answer(playId: string, questionId: string, optionId: string | null): Promise<PlayActionResult<{ outcome: AnswerOutcome }>>;
  finish(playId: string): Promise<PlayActionResult<{ result: PlayResult }>>;
}

interface PreviewAnswer {
  questionId: string;
  optionId: string | null;
  correctOptionId: string | null;
  isCorrect: boolean;
  points: number;
  elapsedMs: number;
}

/**
 * The admin's "Vista previa": the same rules as a real play, scored in the browser with the draft's answer key and
 * saved nowhere. Only the panel builds one (it alone receives the answer key). `now` is injectable for tests.
 */
export function createPreviewBackend(trivia: PublicTrivia, answerKey: ReadonlyMap<string, string>, now: () => number = Date.now): PlayBackend {
  const shownAt = new Map<string, number>();
  const answers: PreviewAnswer[] = [];
  const revealEach = trivia.settings.revealMode === "each";
  let questions = trivia.questions;

  return {
    async start() {
      shownAt.clear();
      answers.length = 0;
      questions = applyLayout(trivia.questions, buildLayout(trivia.questions, trivia.settings));
      return { ok: true, play: { playId: "preview", questions, answered: [], current: null, score: 0, isRanked: false } };
    },
    async show(_playId, questionId) {
      if (!shownAt.has(questionId)) shownAt.set(questionId, now());
      return { ok: true, elapsedMs: now() - (shownAt.get(questionId) ?? now()) };
    },
    async answer(_playId, questionId, optionId) {
      const question = questions.find((candidate) => candidate.id === questionId);
      const started = shownAt.get(questionId);
      if (!question || started === undefined || answers.some((answer) => answer.questionId === questionId)) return { ok: false, error: "preview" };
      const correctOptionId = answerKey.get(questionId) ?? null;
      const scored = scoreAnswer(optionId, correctOptionId, now() - started, questionRules(question, trivia.settings));
      const recorded = {
        questionId,
        optionId: scored.timedOut ? null : optionId,
        correctOptionId,
        isCorrect: scored.isCorrect,
        points: scored.points,
        elapsedMs: scored.elapsedMs,
      };
      answers.push(recorded);
      const base = { questionId, optionId: recorded.optionId, timedOut: scored.timedOut };
      return { ok: true, outcome: revealEach ? { ...base, isCorrect: recorded.isCorrect, points: recorded.points, correctOptionId } : base };
    },
    async finish() {
      const totals = totalAnswers(answers);
      return {
        ok: true,
        result: {
          ...totals,
          questionCount: questions.length,
          isRanked: false,
          review: answers.map(({ questionId, optionId, correctOptionId, isCorrect, points }) => ({ questionId, optionId, correctOptionId, isCorrect, points })),
          leaderboard: null,
        },
      };
    },
  };
}
