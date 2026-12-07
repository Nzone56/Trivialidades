import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { MEDIA_COPY } from "../copy";
import type { DecodedSong } from "../lib/audioBrowser";
import { SOURCE_MAX_BYTES } from "../lib/audioClip";
import type { UploadMediaResult } from "../types/upload";
import type { EncoderRequest, EncoderResponse } from "../workers/messages";

import { AudioClipPicker } from "./AudioClipPicker";

const RATE = 100;
const decodeSong = vi.fn<(file: File) => Promise<DecodedSong>>();
const uploadMedia = vi.fn<(formData: FormData) => Promise<UploadMediaResult>>();
const encoded: EncoderRequest[] = [];
let failEncoding = false;

class FakeWorker {
  onmessage: ((event: MessageEvent<EncoderResponse>) => void) | null = null;
  onerror: (() => void) | null = null;
  postMessage(request: EncoderRequest) {
    encoded.push(request);
    queueMicrotask(() => {
      const send = (data: EncoderResponse) => this.onmessage?.({ data } as MessageEvent<EncoderResponse>);
      send({ type: "progress", progress: 0.5 });
      send(failEncoding ? { type: "error" } : { type: "done", data: new Uint8Array([0x49, 0x44, 0x33, 4]) });
    });
  }
  terminate() {}
}

vi.mock("../lib/audioBrowser", () => ({
  decodeSong: (file: File) => decodeSong(file),
  createMp3Worker: () => new FakeWorker(),
  getAudioContext: () => {
    throw new Error("no audio in tests");
  },
}));
vi.mock("../server/actions", () => ({ uploadMedia: (formData: FormData) => uploadMedia(formData) }));

const copy = MEDIA_COPY.clip;
const { errors } = MEDIA_COPY;

function song(seconds: number): DecodedSong {
  const channel = new Float32Array(seconds * RATE).fill(0.5);
  return { channels: [channel], sampleRate: RATE, duration: seconds, buffer: {} as AudioBuffer };
}

const pickFile = (file = new File(["song"], "song.mp3", { type: "audio/mpeg" })) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file input");
  fireEvent.change(input, { target: { files: [file] } });
};

beforeEach(() => {
  encoded.length = 0;
  failEncoding = false;
  decodeSong.mockResolvedValue(song(240));
  uploadMedia.mockResolvedValue({
    ok: true,
    media: { id: "m1", kind: "audio", path: "audio/x.mp3", url: "/media/audio/x.mp3", bytes: 4, mime: "audio/mpeg", durationMs: 24000 },
  });
});

afterEach(() => vi.clearAllMocks());

describe("AudioClipPicker", () => {
  it("selects the first 24 s of a 4-minute song, encodes only that fragment and uploads it", async () => {
    const onPicked = vi.fn();
    render(<AudioClipPicker onPicked={onPicked} />);
    pickFile();

    const window = await screen.findByRole("slider", { name: copy.window });
    expect(window).toHaveAttribute("aria-valuenow", "0");
    expect(window).toHaveAttribute("aria-valuetext", copy.windowValue("0:00.0", "0:24.0"));

    await userEvent.click(screen.getByRole("button", { name: copy.use }));
    await waitFor(() => expect(onPicked).toHaveBeenCalledWith({ id: "m1", path: "audio/x.mp3", url: "/media/audio/x.mp3", durationMs: 24000 }));

    // Only the fragment reaches the encoder: 24 s of samples, never the whole song.
    expect(encoded[0]?.channels[0]).toHaveLength(24 * RATE);
    const sent = uploadMedia.mock.calls[0]?.[0];
    expect(sent?.get("durationMs")).toBe("24000");
    expect((sent?.get("file") as File).type).toBe("audio/mpeg");
  });

  it("moves the window with the keyboard and keeps it inside the song", async () => {
    render(<AudioClipPicker onPicked={vi.fn()} />);
    pickFile();
    const window = await screen.findByRole("slider", { name: copy.window });

    fireEvent.keyDown(window, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(window).toHaveAttribute("aria-valuenow", "6");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.keyDown(window, { key: "ArrowDown" });
    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(window).toHaveAttribute("aria-valuenow", "5");
    fireEvent.keyDown(window, { key: "End" });
    expect(window).toHaveAttribute("aria-valuenow", "216");
    fireEvent.keyDown(window, { key: "Home" });
    expect(window).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(window, { key: "a" });
    expect(window).toHaveAttribute("aria-valuenow", "0");
  });

  it("applies a typed length on blur, clamped to 5–45 s, without clamping each keystroke", async () => {
    const user = userEvent.setup();
    render(<AudioClipPicker onPicked={vi.fn()} />);
    pickFile();
    await screen.findByRole("slider", { name: copy.window });

    const length = screen.getByLabelText(copy.length);
    await user.clear(length);
    await user.type(length, "30");
    expect(length).toHaveValue(30);
    await user.tab();
    expect(screen.getByRole("slider", { name: copy.window })).toHaveAttribute("aria-valuetext", copy.windowValue("0:00.0", "0:30.0"));

    // The commit remounts the field with the new value: query it again.
    await user.clear(screen.getByLabelText(copy.length));
    await user.type(screen.getByLabelText(copy.length), "90{Enter}");
    expect(screen.getByLabelText(copy.length)).toHaveValue(45);

    // An empty field falls back to the current value.
    fireEvent.change(screen.getByLabelText(copy.length), { target: { value: "" } });
    fireEvent.blur(screen.getByLabelText(copy.length));
    expect(screen.getByLabelText(copy.length)).toHaveValue(45);

    const start = screen.getByLabelText(copy.start);
    await user.clear(start);
    await user.type(start, "300");
    await user.tab();
    expect(screen.getByLabelText(copy.start)).toHaveValue(195);
  });

  it.each([
    ["a song over 50 MB", () => pickFile(new File([new Uint8Array(1)], "big.wav")), errors.songTooLarge, true],
    ["a file the browser can't decode", () => (decodeSong.mockRejectedValueOnce(new Error("bad")), pickFile()), errors.songUndecodable, false],
    ["a song shorter than 5 s", () => (decodeSong.mockResolvedValueOnce(song(3)), pickFile()), errors.songTooShort, false],
  ])("explains %s in Spanish", async (_, act, message, oversized) => {
    if (oversized) vi.spyOn(File.prototype, "size", "get").mockReturnValueOnce(SOURCE_MAX_BYTES + 1);
    render(<AudioClipPicker onPicked={vi.fn()} />);
    act();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });

  it("explains an encoding failure and an upload refusal, and uploads nothing on failure", async () => {
    const onPicked = vi.fn();
    render(<AudioClipPicker onPicked={onPicked} />);
    pickFile();
    await screen.findByRole("slider", { name: copy.window });

    failEncoding = true;
    await userEvent.click(screen.getByRole("button", { name: copy.use }));
    expect(await screen.findByRole("alert")).toHaveTextContent(errors.encodeFailed);
    expect(uploadMedia).not.toHaveBeenCalled();

    failEncoding = false;
    uploadMedia.mockResolvedValueOnce({ ok: false, error: errors.quotaExceeded });
    await userEvent.click(screen.getByRole("button", { name: copy.use }));
    expect(await screen.findByRole("alert")).toHaveTextContent(errors.quotaExceeded);
    expect(onPicked).not.toHaveBeenCalled();
  });

  it("can be cancelled before and after picking a song", async () => {
    const onCancel = vi.fn();
    render(<AudioClipPicker onPicked={vi.fn()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: copy.cancel }));
    pickFile();
    await screen.findByRole("slider", { name: copy.window });
    await userEvent.click(screen.getByRole("button", { name: copy.cancel }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
