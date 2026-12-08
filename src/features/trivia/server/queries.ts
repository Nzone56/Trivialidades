import "server-only";

import { and, asc, count, desc, eq, inArray, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { requireAdmin } from "@/features/admin/server/auth";
import { getDb } from "@/shared/lib/db/client";
import { correctOptions, questionOptions, questions, trivias, type Trivia } from "@/shared/lib/db/schema";

import {
  DEFAULT_INTRO,
  DEFAULT_QUESTION_AUDIO,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
  introSchema,
  questionAudioSchema,
  readCustomization,
  settingsSchema,
  themeSchema,
  type Intro,
  type QuestionAudio,
  type Settings,
  type Theme,
} from "../types/customization";
import type { TriviaDraft, TriviaListItem, TriviaMeta } from "../types/trivia";

export const TRIVIAS_CACHE_TAG = "trivias";

/**
 * A trivia as the builder edits it, answer key included. No auth check: only for callers that already verified the
 * admin (the builder query below and the trivia Server Actions). Never use it in a public query.
 */
export async function loadTriviaDraft(id: string): Promise<{ draft: TriviaDraft; row: Trivia } | null> {
  const db = getDb();
  const [row] = await db.select().from(trivias).where(eq(trivias.id, id));
  if (!row) return null;

  const questionRows = await db.select().from(questions).where(eq(questions.triviaId, id)).orderBy(asc(questions.position));
  const questionIds = questionRows.map((question) => question.id);
  const [optionRows, correctRows] =
    questionIds.length === 0
      ? [[], []]
      : await Promise.all([
          db.select().from(questionOptions).where(inArray(questionOptions.questionId, questionIds)).orderBy(asc(questionOptions.position)),
          db.select().from(correctOptions).where(inArray(correctOptions.questionId, questionIds)),
        ]);
  const correctByQuestion = new Map(correctRows.map((correct) => [correct.questionId, correct.optionId]));

  return {
    row,
    draft: {
      id: row.id,
      title: row.title,
      slug: row.slug,
      description: row.description,
      coverPath: row.coverPath,
      theme: readCustomization(themeSchema, row.theme, DEFAULT_THEME),
      intro: readCustomization(introSchema, row.intro, DEFAULT_INTRO),
      settings: readCustomization(settingsSchema, row.settings, DEFAULT_SETTINGS),
      questions: questionRows.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        imagePath: question.imagePath,
        audioPath: question.audioPath,
        audioDurationMs: question.audioDurationMs,
        options: optionRows.filter((option) => option.questionId === question.id).map((option) => ({ id: option.id, label: option.label, imagePath: option.imagePath })),
        correctOptionId: correctByQuestion.get(question.id) ?? null,
        timerSeconds: question.timerSeconds,
        points: question.points,
        audio: readCustomization(questionAudioSchema, question.audio, DEFAULT_QUESTION_AUDIO),
      })),
    },
  };
}

/** Admin: one trivia for the builder, or null. Dynamic, and resolves the admin first (redirects anyone else). */
export async function getTriviaForBuilder(id: string): Promise<{ draft: TriviaDraft; meta: TriviaMeta } | null> {
  await requireAdmin();
  const loaded = await loadTriviaDraft(id);
  if (!loaded) return null;
  return { draft: loaded.draft, meta: { status: loaded.row.status, isSlugLocked: loaded.row.publishedAt !== null } };
}

/** Admin: every trivia, newest edit first, drafts included. */
export async function listTriviasForAdmin(): Promise<TriviaListItem[]> {
  await requireAdmin();
  return getDb()
    .select({
      id: trivias.id,
      title: trivias.title,
      slug: trivias.slug,
      status: trivias.status,
      coverPath: trivias.coverPath,
      updatedAt: trivias.updatedAt,
      questionCount: count(questions.id),
    })
    .from(trivias)
    .leftJoin(questions, eq(questions.triviaId, trivias.id))
    .groupBy(trivias.id)
    .orderBy(desc(trivias.updatedAt));
}

export interface PublicOption {
  id: string;
  label: string;
  imagePath: string | null;
}

export interface PublicQuestion {
  id: string;
  prompt: string;
  imagePath: string | null;
  audioPath: string | null;
  audioDurationMs: number | null;
  /** The question's own timer and points, or null for the trivia's defaults (`settings`). */
  timerSeconds: number | null;
  points: number | null;
  audio: QuestionAudio;
  options: PublicOption[];
}

export interface PublicTrivia {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverPath: string | null;
  theme: Theme;
  intro: Intro;
  settings: Settings;
  questions: PublicQuestion[];
}

/**
 * Public: a published trivia with its questions and options, or null for drafts and unknown slugs. The answer key
 * (`correct_options`) is never selected here: it reaches a player only through the scoring module, after answering.
 * Cached; every trivia write calls `updateTag(TRIVIAS_CACHE_TAG)`.
 */
export async function getPublishedTrivia(slug: string): Promise<PublicTrivia | null> {
  "use cache";
  cacheTag(TRIVIAS_CACHE_TAG);
  cacheLife("days");
  return readPublishedTrivia(eq(trivias.slug, slug));
}

/** A published trivia as the home grid and the sitemap list it. */
export interface PublishedTriviaCard {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverPath: string | null;
  questionCount: number;
  publishedAt: Date | null;
  updatedAt: Date;
}

/**
 * Public: every published trivia, newest first, for the home grid and the sitemap. Drafts never appear. Cached; every
 * trivia write (publishing and unpublishing included) refreshes it with `updateTag(TRIVIAS_CACHE_TAG)`.
 */
export async function getPublishedTrivias(): Promise<PublishedTriviaCard[]> {
  "use cache";
  cacheTag(TRIVIAS_CACHE_TAG);
  cacheLife("days");
  return getDb()
    .select({
      id: trivias.id,
      slug: trivias.slug,
      title: trivias.title,
      description: trivias.description,
      coverPath: trivias.coverPath,
      questionCount: count(questions.id),
      publishedAt: trivias.publishedAt,
      updatedAt: trivias.updatedAt,
    })
    .from(trivias)
    .leftJoin(questions, eq(questions.triviaId, trivias.id))
    .where(eq(trivias.status, "published"))
    .groupBy(trivias.id)
    .orderBy(desc(trivias.publishedAt), desc(trivias.updatedAt));
}

/**
 * Uncached: a published trivia by id, for the play actions, which must see the trivia as it is now (it may have been
 * unpublished a moment ago). Same shape and rules as `getPublishedTrivia`: never the answer key.
 */
export async function loadPublishedTriviaById(id: string): Promise<PublicTrivia | null> {
  return readPublishedTrivia(eq(trivias.id, id));
}

async function readPublishedTrivia(match: SQL): Promise<PublicTrivia | null> {
  const db = getDb();
  const [trivia] = await db
    .select({
      id: trivias.id,
      slug: trivias.slug,
      title: trivias.title,
      description: trivias.description,
      coverPath: trivias.coverPath,
      theme: trivias.theme,
      intro: trivias.intro,
      settings: trivias.settings,
    })
    .from(trivias)
    .where(and(match, eq(trivias.status, "published")));
  if (!trivia) return null;

  const questionRows = await db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      imagePath: questions.imagePath,
      audioPath: questions.audioPath,
      audioDurationMs: questions.audioDurationMs,
      timerSeconds: questions.timerSeconds,
      points: questions.points,
      audio: questions.audio,
    })
    .from(questions)
    .where(eq(questions.triviaId, trivia.id))
    .orderBy(asc(questions.position));
  const questionIds = questionRows.map((question) => question.id);
  const optionRows =
    questionIds.length === 0
      ? []
      : await db
          .select({ id: questionOptions.id, questionId: questionOptions.questionId, label: questionOptions.label, imagePath: questionOptions.imagePath })
          .from(questionOptions)
          .where(inArray(questionOptions.questionId, questionIds))
          .orderBy(asc(questionOptions.position));

  return {
    ...trivia,
    theme: readCustomization(themeSchema, trivia.theme, DEFAULT_THEME),
    intro: readCustomization(introSchema, trivia.intro, DEFAULT_INTRO),
    settings: readCustomization(settingsSchema, trivia.settings, DEFAULT_SETTINGS),
    questions: questionRows.map((question) => ({
      ...question,
      audio: readCustomization(questionAudioSchema, question.audio, DEFAULT_QUESTION_AUDIO),
      options: optionRows.filter((option) => option.questionId === question.id).map(({ id, label, imagePath }) => ({ id, label, imagePath })),
    })),
  };
}
