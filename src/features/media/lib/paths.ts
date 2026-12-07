import type { MediaKind } from "@/shared/lib/db/schema/media";

import type { MediaMime } from "../types/upload";

const EXTENSIONS: Record<MediaMime, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "audio/mpeg": "mp3",
};

const FOLDERS: Record<MediaKind, string> = { image: "images", audio: "audio" };

const IMAGE_PATH_SOURCE = String.raw`images\/[0-9a-f-]{36}\.(?:webp|png|jpg)`;
const AUDIO_PATH_SOURCE = String.raw`audio\/[0-9a-f-]{36}\.mp3`;
const MEDIA_PATH = new RegExp(`^(?:${IMAGE_PATH_SOURCE}|${AUDIO_PATH_SOURCE})$`);
const IMAGE_PATH = new RegExp(`^${IMAGE_PATH_SOURCE}$`);
const AUDIO_PATH = new RegExp(`^${AUDIO_PATH_SOURCE}$`);
const MEDIA_PATH_ANYWHERE = new RegExp(`${IMAGE_PATH_SOURCE}|${AUDIO_PATH_SOURCE}`, "g");

export const isImagePath = (path: string): boolean => IMAGE_PATH.test(path);
export const isAudioPath = (path: string): boolean => AUDIO_PATH.test(path);

/** Every media path mentioned in a piece of text, e.g. a customization JSON column. */
export function findMediaPaths(text: string): string[] {
  return text.match(MEDIA_PATH_ANYWHERE) ?? [];
}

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
