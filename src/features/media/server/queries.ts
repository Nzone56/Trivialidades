import "server-only";

import { sum } from "drizzle-orm";

import { getDb } from "@/shared/lib/db/client";
import { media } from "@/shared/lib/db/schema";

export const MEDIA_CACHE_TAG = "media";

/**
 * Admin-only reads, so they are dynamic (no `'use cache'`). Callers verify the admin first:
 * these helpers do not, because Server Actions and admin queries already hold the admin.
 */

/** Bytes of every stored file, for the quota guard. */
export async function getMediaUsageBytes(): Promise<number> {
  const [row] = await getDb()
    .select({ total: sum(media.bytes) })
    .from(media);
  return Number(row?.total ?? 0);
}
