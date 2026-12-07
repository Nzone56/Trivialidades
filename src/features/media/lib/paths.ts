import type { MediaKind } from "@/shared/lib/db/schema/media";

import type { MediaMime } from "../types/upload";

const EXTENSIONS: Record<MediaMime, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "audio/mpeg": "mp3",
};

const FOLDERS: Record<MediaKind, string> = { image: "images", audio: "audio" };

const MEDIA_PATH = /^(images\/[0-9a-f-]{36}\.(webp|png|jpg)|audio\/[0-9a-f-]{36}\.mp3)$/;

/** Random, unguessable storage path for a new file: `images/<uuid>.webp`, `audio/<uuid>.mp3`. */
export function mediaPath(kind: MediaKind, mime: MediaMime, id: string): string {
  return `${FOLDERS[kind]}/${id}.${EXTENSIONS[mime]}`;
}

/** True only for paths `mediaPath` can produce, so the public route never looks up anything else. */
export function isMediaPath(path: string): boolean {
  return MEDIA_PATH.test(path);
}

/** Public URL of a stored file. Moving to an object store with its own domain changes only this line. */
export function mediaUrl(path: string): string {
  return `/media/${path}`;
}
