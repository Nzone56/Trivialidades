import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/shared/lib/db/client";
import { mediaObjects } from "@/shared/lib/db/schema";

/**
 * The only module that knows where file bytes live. Today: the `media_objects` table in Turso.
 * Moving to an object store (R2, S3) means rewriting these three functions (and `mediaUrl` in lib/paths.ts);
 * callers only ever pass a path.
 */

export interface StoredObject {
  data: Uint8Array<ArrayBuffer>;
  mime: string;
  bytes: number;
}

export async function putObject(path: string, data: Uint8Array, mime: string): Promise<void> {
  await getDb()
    .insert(mediaObjects)
    .values({ path, data: Buffer.from(data.buffer, data.byteOffset, data.byteLength), mime, bytes: data.byteLength });
}

export async function getObject(path: string): Promise<StoredObject | null> {
  const [row] = await getDb().select().from(mediaObjects).where(eq(mediaObjects.path, path));
  if (!row) return null;
  return { data: new Uint8Array(row.data), mime: row.mime, bytes: row.bytes };
}

/** Deleting a path that doesn't exist is not an error, so a retried delete succeeds. */
export async function deleteObject(path: string): Promise<void> {
  await getDb().delete(mediaObjects).where(eq(mediaObjects.path, path));
}
