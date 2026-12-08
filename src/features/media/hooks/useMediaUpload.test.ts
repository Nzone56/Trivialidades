import { act, renderHook } from "@testing-library/react";

import { MEDIA_COPY } from "../copy";
import type { UploadMediaResult } from "../types/upload";

import { useMediaUpload } from "./useMediaUpload";

const uploadMedia = vi.fn<(formData: FormData) => Promise<UploadMediaResult>>();
const resizeImage = vi.fn<(file: File) => Promise<File>>();
vi.mock("../server/actions", () => ({ uploadMedia: (formData: FormData) => uploadMedia(formData) }));
vi.mock("../lib/resizeImage", () => ({ resizeImage: (file: File) => resizeImage(file) }));

const { errors } = MEDIA_COPY;
const STORED: UploadMediaResult = {
  ok: true,
  media: { id: "id", kind: "image", path: "images/x.webp", url: "/media/images/x.webp", bytes: 4, mime: "image/webp", durationMs: null },
};
const resized = new File(["webp"], "foto.webp", { type: "image/webp" });

beforeEach(() => {
  resizeImage.mockResolvedValue(resized);
  uploadMedia.mockResolvedValue(STORED);
});

afterEach(() => vi.clearAllMocks());

describe("useMediaUpload", () => {
  it("resizes an image, then uploads the resized file", async () => {
    const { result } = renderHook(() => useMediaUpload());
    const original = new File(["jpeg"], "foto.jpg", { type: "image/jpeg" });

    let returned: UploadMediaResult | undefined;
    await act(async () => {
      returned = await result.current.upload({ kind: "image", file: original });
    });

    expect(resizeImage).toHaveBeenCalledWith(original);
    const sent = uploadMedia.mock.calls[0]?.[0];
    expect(sent?.get("kind")).toBe("image");
    expect((sent?.get("file") as File).name).toBe("foto.webp");
    expect(returned).toEqual(STORED);
    expect(result.current).toMatchObject({ status: "done", error: null, isBusy: false });
  });

  it("uploads audio as is, with its duration", async () => {
    const { result } = renderHook(() => useMediaUpload());
    await act(async () => {
      await result.current.upload({ kind: "audio", file: new File(["mp3"], "clip.mp3", { type: "audio/mpeg" }), durationMs: 24000 });
    });
    expect(resizeImage).not.toHaveBeenCalled();
    expect(uploadMedia.mock.calls[0]?.[0].get("durationMs")).toBe("24000");
  });

  it("stops in the browser when the file breaks the shared schema", async () => {
    const { result } = renderHook(() => useMediaUpload());
    await act(async () => {
      await result.current.upload({ kind: "audio", file: new File(["wav"], "clip.wav", { type: "audio/wav" }), durationMs: 24000 });
    });
    expect(uploadMedia).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ status: "error", error: errors.audioType });
  });

  it.each([
    ["the image can't be resized", () => resizeImage.mockRejectedValueOnce(new Error("decode")), errors.resizeFailed],
    ["the server refuses it", () => uploadMedia.mockResolvedValueOnce({ ok: false, error: errors.quotaExceeded }), errors.quotaExceeded],
    ["the request fails", () => uploadMedia.mockRejectedValueOnce(new Error("network")), errors.uploadFailed],
  ])("shows a Spanish error when %s, and reset clears it", async (_, arrange, message) => {
    arrange();
    const { result } = renderHook(() => useMediaUpload());
    await act(async () => {
      await result.current.upload({ kind: "image", file: new File(["jpeg"], "foto.jpg", { type: "image/jpeg" }) });
    });
    expect(result.current).toMatchObject({ status: "error", error: message });

    act(() => result.current.reset());
    expect(result.current).toMatchObject({ status: "idle", error: null });
  });
});
