import { TRIVIA_COPY } from "../copy";
import { MAX_OPTIONS, MIN_OPTIONS, type QuestionDraft, type TriviaDraft } from "../types/trivia";

export type PublishProblem = { kind: "title" } | { kind: "noQuestions" } | { kind: "prompt" | "audio" | "optionCount" | "optionEmpty" | "correct"; question: number };

/** Problems of one question, by kind. Raw data: callers pick the badge or message. */
export function questionProblems(question: QuestionDraft): Array<Extract<PublishProblem, { question: number }>["kind"]> {
  const kinds: Array<Extract<PublishProblem, { question: number }>["kind"]> = [];
  if (!question.prompt.trim()) kinds.push("prompt");
  if (!question.audioPath) kinds.push("audio");
  if (question.options.length < MIN_OPTIONS || question.options.length > MAX_OPTIONS) kinds.push("optionCount");
  if (question.options.some((option) => !option.label.trim() && !option.imagePath)) kinds.push("optionEmpty");
  if (!question.correctOptionId || !question.options.some((option) => option.id === question.correctOptionId)) kinds.push("correct");
  return kinds;
}

/**
 * Why a trivia can't be published yet; empty when it can. Rules: a title, at least one question, and every question
 * with a prompt, an audio clip, 2–6 options (each with text or an image) and exactly one correct option.
 * `question` is 1-based, as shown to the admin.
 */
export function publishProblems(trivia: Pick<TriviaDraft, "title" | "questions">): PublishProblem[] {
  const problems: PublishProblem[] = [];
  if (!trivia.title.trim()) problems.push({ kind: "title" });
  if (trivia.questions.length === 0) problems.push({ kind: "noQuestions" });
  trivia.questions.forEach((question, index) => {
    for (const kind of questionProblems(question)) problems.push({ kind, question: index + 1 });
  });
  return problems;
}

/** Spanish message for a problem, for toasts and the problems list. */
export function describeProblem(problem: PublishProblem): string {
  const copy = TRIVIA_COPY.problems;
  switch (problem.kind) {
    case "title":
      return copy.title;
    case "noQuestions":
      return copy.noQuestions;
    default:
      return copy[problem.kind](problem.question);
  }
}
