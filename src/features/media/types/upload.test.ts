import { MEDIA_COPY } from "../copy";

import { AUDIO_MAX_BYTES, IMAGE_MAX_BYTES, SOUND_MAX_BYTES, uploadMediaSchema } from "./upload";

const file = (bytes: number, type: string) => new File([new Uint8Array(bytes)], "f", { type });
const firstError = (input: unknown) => uploadMediaSchema.safeParse(input).error?.issues[0]?.message;

describe("uploadMediaSchema", () => {
  it("accepts allowed images and audio clips with a duration", () => {
    for (const type of ["image/webp", "image/png", "image/jpeg"]) {
      expect(uploadMediaSchema.safeParse({ kind: "image", file: file(10, type) }).success).toBe(true);
    }
    const audio = uploadMediaSchema.parse({ kind: "audio", file: file(10, "audio/mpeg"), durationMs: "24000" });
    expect(audio).toMatchObject({ kind: "audio", durationMs: 24000 });
    expect(uploadMediaSchema.parse({ kind: "sound", file: file(10, "audio/mpeg"), durationMs: "300" })).toMatchObject({ kind: "sound", durationMs: 300 });
  });

  it.each([
    ["an image over 3 MB", { kind: "image", file: file(IMAGE_MAX_BYTES + 1, "image/webp") }, MEDIA_COPY.errors.imageTooLarge],
    ["a GIF", { kind: "image", file: file(10, "image/gif") }, MEDIA_COPY.errors.imageType],
    ["an empty image", { kind: "image", file: file(0, "image/webp") }, MEDIA_COPY.errors.emptyFile],
    ["a non-file", { kind: "image", file: "data:image/png;base64,xx" }, MEDIA_COPY.errors.imageType],
    ["audio over 2 MB", { kind: "audio", file: file(AUDIO_MAX_BYTES + 1, "audio/mpeg"), durationMs: 24000 }, MEDIA_COPY.errors.audioTooLarge],
    ["a WAV", { kind: "audio", file: file(10, "audio/wav"), durationMs: 24000 }, MEDIA_COPY.errors.audioType],
    ["a 4 s clip", { kind: "audio", file: file(10, "audio/mpeg"), durationMs: 4000 }, MEDIA_COPY.errors.audioDuration],
    ["a 46 s clip", { kind: "audio", file: file(10, "audio/mpeg"), durationMs: 46000 }, MEDIA_COPY.errors.audioDuration],
    ["a missing duration", { kind: "audio", file: file(10, "audio/mpeg") }, MEDIA_COPY.errors.audioDuration],
    ["a sound over 512 KB", { kind: "sound", file: file(SOUND_MAX_BYTES + 1, "audio/mpeg"), durationMs: 300 }, MEDIA_COPY.errors.soundTooLarge],
    ["a sound under 0.1 s", { kind: "sound", file: file(10, "audio/mpeg"), durationMs: 50 }, MEDIA_COPY.errors.soundDuration],
    ["a sound over 10 s", { kind: "sound", file: file(10, "audio/mpeg"), durationMs: 10_001 }, MEDIA_COPY.errors.soundDuration],
    ["a sound that is not an MP3", { kind: "sound", file: file(10, "audio/wav"), durationMs: 300 }, MEDIA_COPY.errors.audioType],
    ["an unknown kind", { kind: "video", file: file(10, "video/mp4") }, MEDIA_COPY.errors.invalidKind],
  ])("refuses %s", (_, input, message) => {
    expect(firstError(input)).toBe(message);
  });
});
