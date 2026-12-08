import { act, renderHook } from "@testing-library/react";

import type { EncoderResponse } from "../workers/messages";

import { useAudioEncoder } from "./useAudioEncoder";

class FakeWorker {
  static last: FakeWorker | null = null;
  onmessage: ((event: MessageEvent<EncoderResponse>) => void) | null = null;
  onerror: (() => void) | null = null;
  posted: unknown[] = [];
  transfer: Transferable[] = [];
  terminated = false;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(message: unknown, transfer: Transferable[]) {
    this.posted.push(message);
    this.transfer = transfer;
  }
  emit(data: EncoderResponse) {
    this.onmessage?.({ data } as MessageEvent<EncoderResponse>);
  }
  terminate() {
    this.terminated = true;
  }
}

const createMp3Worker = vi.fn(() => new FakeWorker());
vi.mock("../lib/audioBrowser", () => ({ createMp3Worker: () => createMp3Worker() }));

const worker = () => FakeWorker.last as FakeWorker;

afterEach(() => {
  FakeWorker.last = null;
  vi.clearAllMocks();
});

describe("useAudioEncoder", () => {
  it("encodes in a worker, reports progress, transfers the buffers and ends the worker", async () => {
    const { result } = renderHook(() => useAudioEncoder());
    const channel = new Float32Array(4);
    let promise!: Promise<Uint8Array>;
    act(() => {
      promise = result.current.encode([channel], 44_100);
    });
    expect(result.current).toMatchObject({ isEncoding: true, progress: 0 });
    expect(worker().posted[0]).toMatchObject({ sampleRate: 44_100, kbps: 128 });
    expect(worker().transfer).toEqual([channel.buffer]);

    act(() => worker().emit({ type: "progress", progress: 0.4 }));
    expect(result.current.progress).toBe(0.4);

    const mp3 = new Uint8Array([1, 2]);
    await act(async () => worker().emit({ type: "done", data: mp3 }));
    await expect(promise).resolves.toBe(mp3);
    expect(worker().terminated).toBe(true);
    expect(result.current).toMatchObject({ isEncoding: false, progress: null });
  });

  it.each([
    ["the encoder reports an error", () => worker().emit({ type: "error" })],
    ["the worker crashes", () => worker().onerror?.()],
  ])("rejects when %s", async (_, fail) => {
    const { result } = renderHook(() => useAudioEncoder());
    let promise!: Promise<Uint8Array>;
    act(() => {
      promise = result.current.encode([new Float32Array(1)], 44_100);
    });
    const outcome = promise.then(
      () => "resolved",
      () => "rejected"
    );
    await act(async () => fail());
    expect(await outcome).toBe("rejected");
    expect(result.current.isEncoding).toBe(false);
  });

  it("rejects when no worker can be created", async () => {
    createMp3Worker.mockImplementationOnce(() => {
      throw new Error("no workers");
    });
    const { result } = renderHook(() => useAudioEncoder());
    await act(async () => {
      await expect(result.current.encode([new Float32Array(1)], 44_100)).rejects.toThrow("no workers");
    });
    expect(result.current.isEncoding).toBe(false);
  });

  it("ends a running worker on unmount and when a new encode starts", () => {
    const { result, unmount } = renderHook(() => useAudioEncoder());
    act(() => void result.current.encode([new Float32Array(1)], 44_100).catch(() => undefined));
    const first = worker();
    act(() => void result.current.encode([new Float32Array(1)], 44_100).catch(() => undefined));
    expect(first.terminated).toBe(true);
    const second = worker();
    unmount();
    expect(second.terminated).toBe(true);
  });
});
