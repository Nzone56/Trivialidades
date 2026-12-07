import { z } from "zod";

import { isAudioPath, isImagePath } from "@/features/media/lib/paths";
import { AUDIO_MAX_DURATION_MS, AUDIO_MIN_DURATION_MS } from "@/features/media/types/upload";

import { TRIVIA_COPY } from "../copy";

import { introSchema, POINTS_MAX, POINTS_MIN, questionAudioSchema, settingsSchema, themeSchema, TIMER_MAX, TIMER_MIN } from "./customization";

const { errors } = TRIVIA_COPY;

export const TITLE_MAX = 120;
export const SLUG_MAX = 80;
export const DESCRIPTION_MAX = 500;
export const PROMPT_MAX = 300;
export const OPTION_LABEL_MAX = 120;
export const MAX_QUESTIONS = 100;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
/** Options a new question starts with. */
export const DEFAULT_OPTION_COUNT = 4;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const id = z.uuid(errors.invalid);
const imagePath = z.string().refine(isImagePath, errors.badMedia).nullable();

export const optionDraftSchema = z.object({
  id,
  label: z.string().trim().max(OPTION_LABEL_MAX, errors.textTooLong),
  imagePath,
});

export const questionDraftSchema = z
  .object({
    id,
    prompt: z.string().trim().max(PROMPT_MAX, errors.textTooLong),
    imagePath,
    audioPath: z.string().refine(isAudioPath, errors.badMedia).nullable(),
    audioDurationMs: z.number().int().min(AUDIO_MIN_DURATION_MS, errors.badMedia).max(AUDIO_MAX_DURATION_MS, errors.badMedia).nullable(),
    options: z.array(optionDraftSchema).max(MAX_OPTIONS, errors.tooManyOptions),
    correctOptionId: id.nullable(),
    /** Overrides of the trivia's defaults (`settings.timerSeconds` / `settings.points`); null uses the default. */
    timerSeconds: z.number().int().min(TIMER_MIN, errors.timerRange).max(TIMER_MAX, errors.timerRange).nullable(),
    points: z.number().int().min(POINTS_MIN, errors.pointsRange).max(POINTS_MAX, errors.pointsRange).nullable(),
    audio: questionAudioSchema,
  })
  .refine((question) => (question.audioPath === null) === (question.audioDurationMs === null), { message: errors.badMedia, path: ["audioDurationMs"] })
  .refine((question) => question.correctOptionId === null || question.options.some((option) => option.id === question.correctOptionId), {
    message: errors.badCorrect,
    path: ["correctOptionId"],
  });

/**
 * The builder's source of truth: one serializable object for the whole trivia, edited by `builderReducer` and sent
 * whole to `saveTrivia`. Lenient on purpose (a draft may be incomplete); `publishProblems` holds the publish rules.
 * Shared by the builder and the Server Actions, which parse it again.
 */
export const triviaDraftSchema = z
  .object({
    id,
    title: z.string().trim().min(1, errors.titleRequired).max(TITLE_MAX, errors.titleTooLong),
    slug: z.string().max(SLUG_MAX, errors.slugInvalid).regex(SLUG_PATTERN, errors.slugInvalid),
    description: z.string().trim().max(DESCRIPTION_MAX, errors.descriptionTooLong),
    coverPath: imagePath,
    theme: themeSchema,
    intro: introSchema,
    settings: settingsSchema,
    questions: z.array(questionDraftSchema).max(MAX_QUESTIONS, errors.tooManyQuestions),
  })
  .refine(
    (trivia) => {
      const ids = trivia.questions.flatMap((question) => [question.id, ...question.options.map((option) => option.id)]);
      return new Set([trivia.id, ...ids]).size === ids.length + 1;
    },
    { message: errors.duplicateIds, path: ["questions"] }
  );

export type TriviaDraft = z.infer<typeof triviaDraftSchema>;
export type QuestionDraft = TriviaDraft["questions"][number];
export type OptionDraft = QuestionDraft["options"][number];

export const triviaIdSchema = z.uuid();

/** What the builder page needs besides the draft. */
export interface TriviaMeta {
  status: "draft" | "published";
  /** First publish; once set the slug is fixed. */
  isSlugLocked: boolean;
}

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; problems?: string[] };

/** A row of the admin's trivias list. */
export interface TriviaListItem {
  id: string;
  title: string;
  slug: string;
  status: "draft" | "published";
  questionCount: number;
  updatedAt: Date;
  coverPath: string | null;
}
