import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;

/**
 * A trivia and its customization. Visibility lives in `features/trivia/server`: public queries return only
 * `status = 'published'` rows (and only their questions); every write is admin-only (CLAUDE.md §3).
 */
export const trivias = sqliteTable(
  "trivias",
  {
    id: text("id").primaryKey(),
    // Unique, from the title. Fixed once the trivia was first published (`published_at` is set).
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    coverPath: text("cover_path"),
    status: text("status", { enum: ["draft", "published"] })
      .notNull()
      .default("draft"),
    // Customization (#6), validated by one shared Zod schema. `{}` means "all defaults".
    theme: text("theme", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    intro: text("intro", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    settings: text("settings", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
    // First publish. Kept when the trivia is unpublished, so the slug stays fixed for links already shared.
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
  },
  (table) => [uniqueIndex("trivias_slug_unique").on(table.slug), index("trivias_status_idx").on(table.status)]
);

export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    triviaId: text("trivia_id")
      .notNull()
      .references(() => trivias.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    prompt: text("prompt").notNull().default(""),
    imagePath: text("image_path"),
    audioPath: text("audio_path"),
    audioDurationMs: integer("audio_duration_ms"),
    // Null = the trivia's default (#6).
    timerSeconds: integer("timer_seconds"),
    points: integer("points"),
    audio: text("audio", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [index("questions_trivia_idx").on(table.triviaId, table.position)]
);

export const questionOptions = sqliteTable(
  "question_options",
  {
    id: text("id").primaryKey(),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    label: text("label").notNull().default(""),
    imagePath: text("image_path"),
  },
  (table) => [index("question_options_question_idx").on(table.questionId, table.position)]
);

/**
 * The answer key: one correct option per question. Kept apart so no public query can select it by accident.
 * Read only by the builder (admin) and the scoring module (#8); never sent to a player before they answer.
 */
export const correctOptions = sqliteTable(
  "correct_options",
  {
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    optionId: text("option_id")
      .notNull()
      .references(() => questionOptions.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.questionId] })]
);

export type Trivia = typeof trivias.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type QuestionOption = typeof questionOptions.$inferSelect;
export type TriviaStatus = Trivia["status"];
