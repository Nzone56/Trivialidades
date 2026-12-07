import type { PlayLayoutItem } from "@/shared/lib/db/schema/play";

/** A new array in random order (Fisher–Yates). `random` is injectable so tests are deterministic. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap] as T, result[index] as T];
  }
  return result;
}

/**
 * The order one play shows questions and options in, decided once at start (and stored, so a reload keeps it).
 * Without shuffling it is the trivia's own order.
 */
export function buildLayout(
  questions: readonly { id: string; options: readonly { id: string }[] }[],
  { shuffleQuestions, shuffleOptions }: { shuffleQuestions: boolean; shuffleOptions: boolean },
  random: () => number = Math.random
): PlayLayoutItem[] {
  const ordered = shuffleQuestions ? shuffle(questions, random) : [...questions];
  return ordered.map((question) => {
    const optionIds = question.options.map((option) => option.id);
    return { questionId: question.id, optionIds: shuffleOptions ? shuffle(optionIds, random) : optionIds };
  });
}

/**
 * The trivia's questions in a layout's order, each with its options in that order. Questions or options removed since
 * the play started are skipped; ones added since are left out (the play keeps the set it started with).
 */
export function applyLayout<Q extends { id: string; options: O[] }, O extends { id: string }>(questions: readonly Q[], layout: readonly PlayLayoutItem[]): Q[] {
  const byId = new Map(questions.map((question) => [question.id, question]));
  return layout.flatMap((item) => {
    const question = byId.get(item.questionId);
    if (!question) return [];
    const options = new Map(question.options.map((option) => [option.id, option]));
    return [{ ...question, options: item.optionIds.flatMap((id) => options.get(id) ?? []) }];
  });
}
