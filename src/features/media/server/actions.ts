"use server";

import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";

import { getAdmin } from "@/features/admin/server/auth";
import { getDb } from "@/shared/lib/db/client";
import { media } from "@/shared/lib/db/schema";
import { getServerEnv } from "@/shared/lib/env";

import { MEDIA_COPY } from "../copy";
import { mediaPath, mediaUrl } from "../lib/paths";
import { exceedsQuota } from "../lib/quota";
import { sniffMime } from "../lib/sniffMime";
import { mediaIdSchema, uploadMediaSchema, type DeleteMediaResult, type MediaMime, type UploadMediaResult } from "../types/upload";

import { getMediaById, getMediaUsageBytes, MEDIA_CACHE_TAG } from "./queries";
import { deleteObject, putObject } from "./storage";

const { errors } = MEDIA_COPY;
const fail = (error: string) => ({ ok: false, error }) as const;

/**
 * Stores one image or audio clip for the admin. Fields: `kind` (`image` | `audio`), `file`, and `durationMs` for audio.
 * Checks, in order: the admin, the shared Zod schema (type, size, duration), the file's real content against its
 * declared type, and the quota (refuses past 80% of `MEDIA_STORAGE_BUDGET_BYTES`). The path is random.
 */
export async function uploadMedia(formData: FormData): Promise<UploadMediaResult> {
  if (!(await getAdmin())) return fail(errors.unauthorized);

  const parsed = uploadMediaSchema.safeParse({
    kind: formData.get("kind"),
    file: formData.get("file"),
    durationMs: formData.get("durationMs") ?? undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? errors.uploadFailed);

  const input = parsed.data;
  // The schema already limited the declared type to the allowed ones.
  const mime = input.file.type as MediaMime;
  const durationMs = input.kind === "audio" ? input.durationMs : null;

  try {
    const data = new Uint8Array(await input.file.arrayBuffer());
    if (sniffMime(data) !== mime) return fail(errors.contentMismatch);
    if (exceedsQuota(await getMediaUsageBytes(), data.byteLength, getServerEnv().MEDIA_STORAGE_BUDGET_BYTES)) return fail(errors.quotaExceeded);

    const id = randomUUID();
    const path = mediaPath(input.kind, mime, id);
    await putObject(path, data, mime);
    try {
      await getDb().insert(media).values({ id, kind: input.kind, path, bytes: data.byteLength, mime, durationMs });
    } catch (error) {
      // No row means nothing would ever delete the object: remove it now.
      await deleteObject(path).catch(() => undefined);
      throw error;
    }

    updateTag(MEDIA_CACHE_TAG);
    return { ok: true, media: { id, kind: input.kind, path, url: mediaUrl(path), bytes: data.byteLength, mime, durationMs } };
  } catch {
    return fail(errors.uploadFailed);
  }
}

/** Deletes a file and its `media` row. For the builder, when a question, option or trivia drops its media. */
export async function deleteMedia(id: unknown): Promise<DeleteMediaResult> {
  if (!(await getAdmin())) return fail(errors.unauthorized);

  const parsed = mediaIdSchema.safeParse(id);
  if (!parsed.success) return fail(errors.notFound);

  try {
    const row = await getMediaById(parsed.data);
    if (!row) return fail(errors.notFound);
    // Object first: if it fails, the row stays and the delete can be retried.
    await deleteObject(row.path);
    await getDb().delete(media).where(eq(media.id, row.id));
    updateTag(MEDIA_CACHE_TAG);
    return { ok: true };
  } catch {
    return fail(errors.deleteFailed);
  }
}
