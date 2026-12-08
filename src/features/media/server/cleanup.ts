import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/shared/lib/db/client";
import { media } from "@/shared/lib/db/schema";

import { deleteObject } from "./storage";

/**
 * Deletes stored files by path, object first and then its `media` row, for callers that already hold the admin
 * (trivia actions) or run as the cron. Best effort: a file that fails keeps its row, so the next sweep retries it.
 * Returns the paths that were deleted.
 */
export async function deleteMediaFiles(paths: Iterable<string>): Promise<string[]> {
  const deleted: string[] = [];
  for (const path of new Set(paths)) {
    try {
      await deleteObject(path);
      deleted.push(path);
    } catch {
      // Keep the row: the orphan sweep will try again.
    }
  }
  if (deleted.length > 0) await getDb().delete(media).where(inArray(media.path, deleted));
  return deleted;
}
