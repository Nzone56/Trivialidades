import { readyDraft, readyQuestion } from "@/features/trivia/test/fixtures";

import { previewFromDraft } from "./preview";

describe("previewFromDraft", () => {
  it("splits the answer key off the questions and leaves out unplayable ones", () => {
    const playable = readyQuestion();
    const unanswered = readyQuestion({ correctOptionId: null });
    const draft = readyDraft({ questions: [playable, readyQuestion({ options: [], correctOptionId: null }), unanswered] });
    const { trivia, answerKey } = previewFromDraft(draft);
    expect(trivia.questions.map((question) => question.id)).toEqual([playable.id, unanswered.id]);
    expect(trivia.questions.every((question) => !("correctOptionId" in question))).toBe(true);
    expect(answerKey).toEqual({ [playable.id]: playable.correctOptionId });
    expect(trivia).toMatchObject({ id: draft.id, slug: draft.slug, title: draft.title, settings: draft.settings });
  });
});
