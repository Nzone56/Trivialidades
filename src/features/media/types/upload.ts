import { z } from "zod";

import { MEDIA_COPY } from "../copy";

const MB = 1024 * 1024;

export const IMAGE_MIMES = ["image/webp", "image/png", "image/jpeg"] as const;
export const AUDIO_MIMES = ["audio/mpeg"] as const;
export type MediaMime = (typeof IMAGE_MIMES)[number] | (typeof AUDIO_MIMES)[number];

/**
 * Images arrive already resized to 1600 px WebP, so 3 MB is generous. Every upload body must also fit under the
 * Server Action limit (`experimental.serverActions.bodySizeLimit`, 4 MB) and Vercel's 4.5 MB request cap.
 */
export const IMAGE_MAX_BYTES = 3 * MB;
export const AUDIO_MAX_BYTES = 2 * MB;
export const IMAGE_MAX_DIMENSION = 1600;
/** Clips are 5–45 s (CLAUDE.md §4); a little slack absorbs encoder padding. */
export const AUDIO_MIN_DURATION_MS = 4_900;
export const AUDIO_MAX_DURATION_MS = 45_100;

const { errors } = MEDIA_COPY;

/** Shared by `useMediaUpload` (early check in the browser) and the `uploadMedia` Server Action (the real check). */
export const uploadMediaSchema = z.discriminatedUnion(
  "kind",
  [
    z.object({
      kind: z.literal("image"),
      file: z
        .file(errors.imageType)
        .min(1, errors.emptyFile)
        .max(IMAGE_MAX_BYTES, errors.imageTooLarge)
        .mime([...IMAGE_MIMES], errors.imageType),
    }),
    z.object({
      kind: z.literal("audio"),
      file: z
        .file(errors.audioType)
        .min(1, errors.emptyFile)
        .max(AUDIO_MAX_BYTES, errors.audioTooLarge)
        .mime([...AUDIO_MIMES], errors.audioType),
      durationMs: z.coerce
        .number(errors.audioDuration)
        .int(errors.audioDuration)
        .min(AUDIO_MIN_DURATION_MS, errors.audioDuration)
        .max(AUDIO_MAX_DURATION_MS, errors.audioDuration),
    }),
  ],
  { error: errors.invalidKind }
);

export type UploadMediaInput = z.infer<typeof uploadMediaSchema>;

/** What the builder keeps after an upload: enough to reference and show the file, never the bytes. */
export interface UploadedMedia {
  id: string;
  kind: UploadMediaInput["kind"];
  path: string;
  url: string;
  bytes: number;
  mime: string;
  durationMs: number | null;
}

export type UploadMediaResult = { ok: true; media: UploadedMedia } | { ok: false; error: string };
export type DeleteMediaResult = { ok: true } | { ok: false; error: string };

export const mediaIdSchema = z.uuid();
