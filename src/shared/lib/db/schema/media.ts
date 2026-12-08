import { sql } from "drizzle-orm";
import { blob, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * One row per uploaded file (image or audio clip). Drives the quota guard and orphan cleanup.
 * Admin-only: read and written by `features/media/server`. Players reach files through `/media/<path>`, never this table.
 */
export const media = sqliteTable(
  "media",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["image", "audio"] }).notNull(),
    // Random, unguessable path: `images/<uuid>.webp`, `audio/<uuid>.mp3`.
    path: text("path").notNull().unique(),
    bytes: integer("bytes").notNull(),
    mime: text("mime").notNull(),
    // Audio clips only.
    durationMs: integer("duration_ms"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => [index("media_kind_idx").on(table.kind)]
);

/**
 * The file bytes, keyed by path. Private to `features/media/server/storage.ts`: it is the storage backend.
 * Moving files to an object store (R2, S3) means rewriting storage.ts and dropping this table; nothing else changes.
 */
export const mediaObjects = sqliteTable("media_objects", {
  path: text("path").primaryKey(),
  data: blob("data", { mode: "buffer" }).notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
});

export type Media = typeof media.$inferSelect;
export type MediaKind = Media["kind"];
