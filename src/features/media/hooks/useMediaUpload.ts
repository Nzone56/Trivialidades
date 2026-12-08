import { useCallback, useState } from "react";

import { MEDIA_COPY } from "../copy";
import { resizeImage } from "../lib/resizeImage";
import { uploadMedia } from "../server/actions";
import { uploadMediaSchema, type UploadMediaResult } from "../types/upload";

export type MediaUploadRequest = { kind: "image"; file: File } | { kind: "audio" | "sound"; file: File; durationMs: number };

/** `preparing`: resizing an image in the browser. `uploading`: the Server Action is storing it. */
export type MediaUploadStatus = "idle" | "preparing" | "uploading" | "done" | "error";

const { errors } = MEDIA_COPY;

/**
 * Uploads one image or audio clip for the admin. Images are resized to 1600 px WebP first; everything is checked
 * against the same schema the server uses, so most errors show before any bytes leave the device.
 * Resolves with the action's result, so the caller can store `media.path` / `media.id`.
 */
export function useMediaUpload() {
  const [status, setStatus] = useState<MediaUploadStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const finish = useCallback((result: UploadMediaResult): UploadMediaResult => {
    setStatus(result.ok ? "done" : "error");
    setError(result.ok ? null : result.error);
    return result;
  }, []);

  const upload = useCallback(
    async (request: MediaUploadRequest): Promise<UploadMediaResult> => {
      setStatus("preparing");
      setError(null);

      let file = request.file;
      if (request.kind === "image") {
        try {
          file = await resizeImage(request.file);
        } catch {
          return finish({ ok: false, error: errors.resizeFailed });
        }
      }

      const checked = uploadMediaSchema.safeParse({ ...request, file });
      if (!checked.success) return finish({ ok: false, error: checked.error.issues[0]?.message ?? errors.uploadFailed });

      const formData = new FormData();
      formData.append("kind", request.kind);
      formData.append("file", file);
      if (request.kind !== "image") formData.append("durationMs", String(request.durationMs));

      setStatus("uploading");
      try {
        return finish(await uploadMedia(formData));
      } catch {
        // Network error, or a body over the Server Action limit.
        return finish({ ok: false, error: errors.uploadFailed });
      }
    },
    [finish]
  );

  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
  }, []);

  return { status, error, upload, reset, isBusy: status === "preparing" || status === "uploading" };
}
