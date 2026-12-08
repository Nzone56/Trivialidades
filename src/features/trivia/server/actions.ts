"use server";

import { randomUUID } from "node:crypto";

import { and, eq, inArray, ne, notInArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAdmin } from "@/features/admin/server/auth";
import { getDb } from "@/shared/lib/db/client";
import { correctOptions, media, questionOptions, questions, trivias } from "@/shared/lib/db/schema";

import { TRIVIA_COPY } from "../copy";
import { customizationMediaPaths } from "../lib/customization";
import { triviaBuilderPath } from "../lib/paths";
import { describeProblem, publishProblems } from "../lib/publishProblems";
import { slugify, uniqueSlug } from "../lib/slug";
import { TITLE_MAX, triviaDraftSchema, triviaIdSchema, type ActionResult, type TriviaDraft } from "../types/trivia";

import { deleteUnreferencedMedia } from "./mediaRefs";
import { loadTriviaDraft, TRIVIAS_CACHE_TAG } from "./queries";

const { errors } = TRIVIA_COPY;
/** Take the write lock when the transaction starts, so the checks it reads first can't go stale before it writes. */
const IMMEDIATE = { behavior: "immediate" } as const;
const fail = (error: string, problems?: string[]) => ({ ok: false as const, error, ...(problems ? { problems } : {}) });

class ActionError extends Error {
  constructor(
    readonly userMessage: string,
    readonly problems?: string[]
  ) {
    super(userMessage);
  }
}

function mediaPathsOf(draft: TriviaDraft): Set<string> {
  const paths = new Set<string>();
  const add = (path: string | null) => {
    if (path) paths.add(path);
  };
  add(draft.coverPath);
  customizationMediaPaths(draft.theme, draft.intro, draft.settings).forEach(add);
  for (const question of draft.questions) {
    add(question.imagePath);
    add(question.audioPath);
    question.options.forEach((option) => add(option.imagePath));
  }
  return paths;
}

type TriviaRowState = { status: "draft" | "published"; slug: string; publishedAt: Date | null };

/** Why the saved row refuses this draft: the slug is fixed once published, and a published trivia stays publishable. */
function saveRefusal(row: TriviaRowState, draft: TriviaDraft): ActionError | null {
  if (row.publishedAt && draft.slug !== row.slug) return new ActionError(errors.slugLocked);
  if (row.status === "published") {
    const problems = publishProblems(draft);
    if (problems.length > 0) return new ActionError(errors.publishedNeedsFix, problems.map(describeProblem));
  }
  return null;
}

async function slugsTaken(): Promise<Set<string>> {
  const rows = await getDb().select({ slug: trivias.slug }).from(trivias);
  return new Set(rows.map((row) => row.slug));
}

/** Creates an empty draft and opens it in the builder. */
export async function createTrivia(): Promise<ActionResult> {
  if (!(await getAdmin())) return fail(errors.unauthorized);
  const id = randomUUID();
  try {
    const taken = await slugsTaken();
    await getDb()
      .insert(trivias)
      .values({ id, title: TRIVIA_COPY.untitled, slug: uniqueSlug(slugify(TRIVIA_COPY.untitled), (slug) => taken.has(slug)) });
  } catch {
    return fail(errors.failed);
  }
  updateTag(TRIVIAS_CACHE_TAG);
  redirect(triviaBuilderPath(id));
}

/**
 * Saves the whole trivia in one transaction: general fields, questions (upserted, so their ids stay stable for plays),
 * options, order and answer key. Then deletes the media this save dropped, unless another trivia still uses it.
 * A published trivia must stay publishable; its slug is fixed once it was first published.
 */
export async function saveTrivia(input: unknown): Promise<ActionResult> {
  if (!(await getAdmin())) return fail(errors.unauthorized);

  const parsed = triviaDraftSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? errors.invalid);
  const draft = parsed.data;

  let dropped: string[];
  try {
    const current = await loadTriviaDraft(draft.id);
    if (!current) return fail(errors.notFound);
    const refusal = saveRefusal(current.row, draft);
    if (refusal) throw refusal;

    const db = getDb();
    const [clash] = await db
      .select({ id: trivias.id })
      .from(trivias)
      .where(and(eq(trivias.slug, draft.slug), ne(trivias.id, draft.id)));
    if (clash) return fail(errors.slugTaken);

    // Media this save adds must still exist: a stale tab or the orphan sweep may have deleted it.
    const known = mediaPathsOf(current.draft);
    const added = [...mediaPathsOf(draft)].filter((path) => !known.has(path));
    if (added.length > 0) {
      const stored = await db.select({ path: media.path }).from(media).where(inArray(media.path, added));
      if (stored.length < added.length) return fail(errors.badMedia);
    }

    await db.transaction(async (tx) => {
      // Re-check against the row as it is now (the transaction holds the write lock): another tab may have published it.
      const [row] = await tx.select({ status: trivias.status, slug: trivias.slug, publishedAt: trivias.publishedAt }).from(trivias).where(eq(trivias.id, draft.id));
      if (!row) throw new ActionError(errors.notFound);
      const lateRefusal = saveRefusal(row, draft);
      if (lateRefusal) throw lateRefusal;

      const questionIds = draft.questions.map((question) => question.id);
      const optionIds = draft.questions.flatMap((question) => question.options.map((option) => option.id));

      // Ids are client-made UUIDs: refuse any that already belongs to another trivia or another question.
      if (questionIds.length > 0) {
        const foreign = await tx
          .select({ id: questions.id })
          .from(questions)
          .where(and(inArray(questions.id, questionIds), ne(questions.triviaId, draft.id)));
        if (foreign.length > 0) throw new ActionError(errors.duplicateIds);
      }
      if (optionIds.length > 0) {
        const parentOf = new Map(draft.questions.flatMap((question) => question.options.map((option) => [option.id, question.id] as const)));
        const existing = await tx
          .select({ id: questionOptions.id, questionId: questionOptions.questionId })
          .from(questionOptions)
          .where(inArray(questionOptions.id, optionIds));
        if (existing.some((option) => parentOf.get(option.id) !== option.questionId)) throw new ActionError(errors.duplicateIds);
      }

      await tx
        .update(trivias)
        .set({
          title: draft.title,
          slug: draft.slug,
          description: draft.description,
          coverPath: draft.coverPath,
          theme: draft.theme,
          intro: draft.intro,
          settings: draft.settings,
          updatedAt: new Date(),
        })
        .where(eq(trivias.id, draft.id));

      // Clear the answer key and drop removed options and questions. Explicit deletes: no reliance on FK cascades.
      const ownQuestionIds = tx.select({ id: questions.id }).from(questions).where(eq(questions.triviaId, draft.id));
      await tx.delete(correctOptions).where(inArray(correctOptions.questionId, ownQuestionIds));
      await tx
        .delete(questionOptions)
        .where(and(inArray(questionOptions.questionId, ownQuestionIds), optionIds.length > 0 ? notInArray(questionOptions.id, optionIds) : undefined));
      await tx.delete(questions).where(and(eq(questions.triviaId, draft.id), questionIds.length > 0 ? notInArray(questions.id, questionIds) : undefined));

      for (const [position, question] of draft.questions.entries()) {
        const values = {
          prompt: question.prompt,
          imagePath: question.imagePath,
          audioPath: question.audioPath,
          audioDurationMs: question.audioDurationMs,
          timerSeconds: question.timerSeconds,
          points: question.points,
          audio: question.audio,
          position,
        };
        await tx
          .insert(questions)
          .values({ id: question.id, triviaId: draft.id, ...values })
          .onConflictDoUpdate({ target: questions.id, set: values });
        for (const [optionPosition, option] of question.options.entries()) {
          const optionValues = { label: option.label, imagePath: option.imagePath, position: optionPosition };
          await tx
            .insert(questionOptions)
            .values({ id: option.id, questionId: question.id, ...optionValues })
            .onConflictDoUpdate({ target: questionOptions.id, set: optionValues });
        }
        if (question.correctOptionId) await tx.insert(correctOptions).values({ questionId: question.id, optionId: question.correctOptionId });
      }
    }, IMMEDIATE);

    const kept = mediaPathsOf(draft);
    dropped = [...mediaPathsOf(current.draft)].filter((path) => !kept.has(path));
  } catch (error) {
    if (error instanceof ActionError) return fail(error.userMessage, error.problems);
    return fail(errors.saveFailed);
  }

  updateTag(TRIVIAS_CACHE_TAG);
  // After the commit, best effort: the daily sweep catches anything left behind.
  await deleteUnreferencedMedia(dropped).catch(() => undefined);
  return { ok: true };
}

/** Publishes (only when `publishProblems` is empty, checked on the saved data) or moves a trivia back to draft. */
export async function setTriviaPublished(id: unknown, publish: unknown): Promise<ActionResult> {
  if (!(await getAdmin())) return fail(errors.unauthorized);
  const parsedId = triviaIdSchema.safeParse(id);
  if (!parsedId.success) return fail(errors.notFound);
  const parsedPublish = z.boolean().safeParse(publish);
  if (!parsedPublish.success) return fail(errors.invalid);
  const published = parsedPublish.data;

  try {
    const current = await loadTriviaDraft(parsedId.data);
    if (!current) return fail(errors.notFound);
    if (published) {
      const problems = publishProblems(current.draft);
      if (problems.length > 0) {
        const messages = problems.map(describeProblem);
        return fail(messages[0] ?? errors.invalid, messages);
      }
    }
    const now = new Date();
    await getDb()
      .update(trivias)
      .set({ status: published ? "published" : "draft", updatedAt: now, ...(published && !current.row.publishedAt ? { publishedAt: now } : {}) })
      .where(eq(trivias.id, parsedId.data));
  } catch {
    return fail(errors.failed);
  }
  updateTag(TRIVIAS_CACHE_TAG);
  return { ok: true };
}

/** Copies a trivia (questions, options, answer key, customization) into a new draft. The copy shares the media files. */
export async function duplicateTrivia(id: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getAdmin())) return fail(errors.unauthorized);
  const parsedId = triviaIdSchema.safeParse(id);
  if (!parsedId.success) return fail(errors.notFound);

  const copyId = randomUUID();
  try {
    const db = getDb();
    const [source] = await db.select().from(trivias).where(eq(trivias.id, parsedId.data));
    if (!source) return fail(errors.notFound);
    const sourceQuestions = await db.select().from(questions).where(eq(questions.triviaId, source.id));
    const questionIds = sourceQuestions.map((question) => question.id);
    const [sourceOptions, sourceCorrect] =
      questionIds.length === 0
        ? [[], []]
        : await Promise.all([
            db.select().from(questionOptions).where(inArray(questionOptions.questionId, questionIds)),
            db.select().from(correctOptions).where(inArray(correctOptions.questionId, questionIds)),
          ]);

    const taken = await slugsTaken();
    const suffix = TRIVIA_COPY.copySuffix;
    const title = `${source.title.slice(0, TITLE_MAX - suffix.length)}${suffix}`;
    const newQuestionId = new Map(questionIds.map((questionId) => [questionId, randomUUID()]));
    const newOptionId = new Map(sourceOptions.map((option) => [option.id, randomUUID()]));
    const mapped = (map: Map<string, string>, key: string) => map.get(key) as string;

    await db.transaction(async (tx) => {
      await tx.insert(trivias).values({
        id: copyId,
        title,
        slug: uniqueSlug(slugify(`${source.slug}-copia`), (slug) => taken.has(slug)),
        description: source.description,
        coverPath: source.coverPath,
        theme: source.theme,
        intro: source.intro,
        settings: source.settings,
      });
      if (sourceQuestions.length > 0) {
        await tx.insert(questions).values(sourceQuestions.map((question) => ({ ...question, id: mapped(newQuestionId, question.id), triviaId: copyId })));
      }
      if (sourceOptions.length > 0) {
        await tx
          .insert(questionOptions)
          .values(sourceOptions.map((option) => ({ ...option, id: mapped(newOptionId, option.id), questionId: mapped(newQuestionId, option.questionId) })));
      }
      if (sourceCorrect.length > 0) {
        await tx
          .insert(correctOptions)
          .values(sourceCorrect.map((correct) => ({ questionId: mapped(newQuestionId, correct.questionId), optionId: mapped(newOptionId, correct.optionId) })));
      }
    });
  } catch {
    return fail(errors.failed);
  }
  updateTag(TRIVIAS_CACHE_TAG);
  return { ok: true, id: copyId };
}

/** Deletes a draft with its questions, then its media (unless a copy still uses it). Published trivias are refused. */
export async function deleteTrivia(id: unknown): Promise<ActionResult> {
  if (!(await getAdmin())) return fail(errors.unauthorized);
  const parsedId = triviaIdSchema.safeParse(id);
  if (!parsedId.success) return fail(errors.notFound);

  let paths: Set<string>;
  try {
    const current = await loadTriviaDraft(parsedId.data);
    if (!current) return fail(errors.notFound);
    if (current.row.status !== "draft") return fail(errors.onlyDrafts);
    paths = mediaPathsOf(current.draft);

    await getDb().transaction(async (tx) => {
      // Re-check under the write lock: another tab may have published it since.
      const [row] = await tx.select({ status: trivias.status }).from(trivias).where(eq(trivias.id, parsedId.data));
      if (row?.status !== "draft") throw new ActionError(errors.onlyDrafts);
      const ownQuestionIds = tx.select({ id: questions.id }).from(questions).where(eq(questions.triviaId, parsedId.data));
      await tx.delete(correctOptions).where(inArray(correctOptions.questionId, ownQuestionIds));
      await tx.delete(questionOptions).where(inArray(questionOptions.questionId, ownQuestionIds));
      await tx.delete(questions).where(eq(questions.triviaId, parsedId.data));
      await tx.delete(trivias).where(and(eq(trivias.id, parsedId.data), eq(trivias.status, "draft")));
    }, IMMEDIATE);
  } catch (error) {
    if (error instanceof ActionError) return fail(error.userMessage);
    return fail(errors.failed);
  }
  updateTag(TRIVIAS_CACHE_TAG);
  await deleteUnreferencedMedia(paths).catch(() => undefined);
  return { ok: true };
}
