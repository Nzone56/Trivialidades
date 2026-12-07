"use server";

import { randomUUID } from "node:crypto";

import { updateTag } from "next/cache";

import { getAdmin } from "@/features/admin/server/auth";
import { getDb } from "@/shared/lib/db/client";
import { media } from "@/shared/lib/db/schema";
import { getServerEnv } from "@/shared/lib/env";

import { MEDIA_COPY } from "../copy";
import { mediaPath, mediaUrl } from "../lib/paths";
import { exceedsQuota } from "../lib/quota";
import { sniffMime } from "../lib/sniffMime";
import { uploadMediaSchema, type MediaMime, type UploadMediaResult } from "../types/upload";

import { getMediaUsageBytes, MEDIA_CACHE_TAG } from "./queries";
import { deleteObject, putObject } from "./storage";

const { errors } = MEDIA_COPY;
const fail = (error: string) => ({ ok: false, error }) as const;

/**
 * Stores one image, audio clip or effect sound for the admin. Fields: `kind` (`image` | `audio` | `sound`), `file`, and
 * `durationMs` for audio and sounds (a sound is a short MP3, stored as audio).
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
  const durationMs = input.kind === "image" ? null : input.durationMs;
  const kind = input.kind === "image" ? "image" : "audio";

  try {
    const data = new Uint8Array(await input.file.arrayBuffer());
    if (sniffMime(data) !== mime) return fail(errors.contentMismatch);
    if (exceedsQuota(await getMediaUsageBytes(), data.byteLength, getServerEnv().MEDIA_STORAGE_BUDGET_BYTES)) return fail(errors.quotaExceeded);

    const id = randomUUID();
    const path = mediaPath(kind, mime, id);
    await putObject(path, data, mime);
    try {
      await getDb().insert(media).values({ id, kind, path, bytes: data.byteLength, mime, durationMs });
    } catch (error) {
      // No row means nothing would ever delete the object: remove it now.
      await deleteObject(path).catch(() => undefined);
      throw error;
    }

    updateTag(MEDIA_CACHE_TAG);
    return { ok: true, media: { id, kind, path, url: mediaUrl(path), bytes: data.byteLength, mime, durationMs } };
  } catch {
    return fail(errors.uploadFailed);
  }
}
