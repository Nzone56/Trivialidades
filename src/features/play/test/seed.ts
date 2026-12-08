import { readyDraft } from "@/features/trivia/test/fixtures";
import type { TriviaDraft } from "@/features/trivia/types/trivia";
import { correctOptions, questionOptions, questions, trivias, user } from "@/shared/lib/db/schema";
import type { TestDb } from "@/test/db";

/** Writes a trivia straight to the test database (questions, options, answer key), published unless told otherwise. */
export async function seedTrivia(db: TestDb, draft: TriviaDraft = readyDraft(), status: "draft" | "published" = "published") {
  await db.insert(trivias).values({
    id: draft.id,
    slug: draft.slug,
    title: draft.title,
    description: draft.description,
    coverPath: draft.coverPath,
    status,
    theme: draft.theme,
    intro: draft.intro,
    settings: draft.settings,
    publishedAt: status === "published" ? new Date() : null,
  });
  for (const [position, question] of draft.questions.entries()) {
    await db.insert(questions).values({
      id: question.id,
      triviaId: draft.id,
      position,
      prompt: question.prompt,
      audioPath: question.audioPath,
      audioDurationMs: question.audioDurationMs,
      timerSeconds: question.timerSeconds,
      points: question.points,
      audio: question.audio,
    });
    for (const [optionPosition, option] of question.options.entries()) {
      await db.insert(questionOptions).values({ id: option.id, questionId: question.id, position: optionPosition, label: option.label });
    }
    if (question.correctOptionId) await db.insert(correctOptions).values({ questionId: question.id, optionId: question.correctOptionId });
  }
  return draft;
}

export async function seedUser(db: TestDb, id: string, name = id) {
  await db.insert(user).values({ id, name, email: `${id}@example.com` });
}
