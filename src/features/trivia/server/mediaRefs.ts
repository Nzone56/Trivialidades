import "server-only";

import { lt } from "drizzle-orm";

import { findMediaPaths } from "@/features/media/lib/paths";
import { deleteMediaFiles } from "@/features/media/server/cleanup";
import { getDb } from "@/shared/lib/db/client";
import { media, questionOptions, questions, trivias } from "@/shared/lib/db/schema";

/** Unsaved uploads older than this are orphans: the builder never kept them. */
export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Every media path some trivia still uses: covers, question images and clips, option images, and any path inside the
 * customization JSON (`theme`, `intro`, `settings`, question `audio`), so new customization fields are covered
 * without changing this function. Duplicated trivias share files, which is why deletes check this first.
 */
export async function getReferencedMediaPaths(): Promise<Set<string>> {
  const db = getDb();
  const [triviaRows, questionRows, optionRows] = await Promise.all([
    db.select({ coverPath: trivias.coverPath, theme: trivias.theme, intro: trivias.intro, settings: trivias.settings }).from(trivias),
    db.select({ imagePath: questions.imagePath, audioPath: questions.audioPath, audio: questions.audio }).from(questions),
    db.select({ imagePath: questionOptions.imagePath }).from(questionOptions),
  ]);

  const paths = new Set<string>();
  const add = (path: string | null) => {
    if (path) paths.add(path);
  };
  const addFromJson = (value: unknown) => findMediaPaths(JSON.stringify(value ?? {})).forEach(add);

  for (const row of triviaRows) {
    add(row.coverPath);
    [row.theme, row.intro, row.settings].forEach(addFromJson);
  }
  for (const row of questionRows) {
    add(row.imagePath);
    add(row.audioPath);
    addFromJson(row.audio);
  }
  for (const row of optionRows) add(row.imagePath);
  return paths;
}

/** Deletes the candidates no trivia uses any more (e.g. the media of a removed question). */
export async function deleteUnreferencedMedia(candidates: Iterable<string>): Promise<string[]> {
  const unique = [...new Set(candidates)];
  if (unique.length === 0) return [];
  const referenced = await getReferencedMediaPaths();
  return deleteMediaFiles(unique.filter((path) => !referenced.has(path)));
}

/**
 * Daily cron housekeeping: deletes files uploaded more than a day ago that no trivia uses (an image replaced before
 * saving, a builder tab closed without saving). Recent uploads are kept: the admin may still be editing.
 */
export async function sweepOrphanMedia(now: number = Date.now()): Promise<string[]> {
  const old = await getDb()
    .select({ path: media.path })
    .from(media)
    .where(lt(media.createdAt, new Date(now - ORPHAN_MIN_AGE_MS)));
  return deleteUnreferencedMedia(old.map((row) => row.path));
}
