import type { PublicTrivia } from "@/features/trivia/server/queries";
import type { TriviaDraft } from "@/features/trivia/types/trivia";

/**
 * A saved draft as the play screen sees a published trivia, plus its answer key, for the admin's preview. Questions that
 * can't be played yet (fewer than two options) are left out.
 */
export function previewFromDraft(draft: TriviaDraft): { trivia: PublicTrivia; answerKey: Record<string, string> } {
  const playable = draft.questions.filter((question) => question.options.length >= 2);
  return {
    trivia: {
      id: draft.id,
      slug: draft.slug,
      title: draft.title,
      description: draft.description,
      coverPath: draft.coverPath,
      theme: draft.theme,
      intro: draft.intro,
      settings: draft.settings,
      questions: playable.map(({ correctOptionId: _, ...question }) => question),
    },
    answerKey: Object.fromEntries(playable.flatMap((question) => (question.correctOptionId ? [[question.id, question.correctOptionId]] : []))),
  };
}
