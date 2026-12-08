import { act, renderHook } from "@testing-library/react";

import { useClipPreview } from "./useClipPreview";

interface FakeSource {
  buffer: AudioBuffer | null;
  onended: (() => void) | null;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  connect: ReturnType<typeof vi.fn>;
}

const sources: FakeSource[] = [];
const ramps: Array<[string, number, number]> = [];
const context = {
  state: "suspended" as AudioContextState,
  currentTime: 10,
  destination: {},
  resume: vi.fn(async () => {
    context.state = "running";
  }),
  createGain: () => {
    const gain = {
      gain: {
        setValueAtTime: (value: number, time: number) => ramps.push(["set", value, time]),
        linearRampToValueAtTime: (value: number, time: number) => ramps.push(["ramp", value, time]),
      },
    };
    return { ...gain, connect: () => context.destination };
  },
  createBufferSource: () => {
    const source: FakeSource = {
      buffer: null,
      onended: null,
      start: vi.fn(),
      stop: vi.fn(),
      connect: vi.fn(() => ({ connect: vi.fn() })),
    };
    sources.push(source);
    return source;
  },
};
vi.mock("../lib/audioBrowser", () => ({ getAudioContext: () => context }));

const buffer = {} as AudioBuffer;

afterEach(() => {
  sources.length = 0;
  ramps.length = 0;
  context.state = "suspended";
  vi.clearAllMocks();
});

describe("useClipPreview", () => {
  it("plays exactly the selected range, with the fade the clip will have", async () => {
    const { result } = renderHook(() => useClipPreview(buffer));
    await act(() => result.current.play({ start: 30, length: 24 }, true));

    expect(context.resume).toHaveBeenCalled();
    expect(sources[0]?.buffer).toBe(buffer);
    expect(sources[0]?.start).toHaveBeenCalledWith(10, 30, 24);
    expect(ramps).toEqual([
      ["set", 0, 10],
      ["ramp", 1, 10.5],
      ["set", 1, 33.5],
      ["ramp", 0, 34],
    ]);
    expect(result.current.isPlaying).toBe(true);

    act(() => sources[0]?.onended?.());
    expect(result.current.isPlaying).toBe(false);
  });

  it("plays without a fade, stops, and stops the previous preview when a new one starts", async () => {
    const { result } = renderHook(() => useClipPreview(buffer));
    await act(() => result.current.play({ start: 0, length: 5 }, false));
    expect(ramps).toEqual([]);
    await act(() => result.current.play({ start: 5, length: 5 }, false));
    expect(sources[0]?.stop).toHaveBeenCalled();

    sources[1]?.stop.mockImplementation(() => {
      throw new Error("already stopped");
    });
    act(() => result.current.stop());
    expect(result.current.isPlaying).toBe(false);
  });

  it("does nothing without a song, and stops on unmount", async () => {
    const empty = renderHook(() => useClipPreview(null));
    await act(() => empty.result.current.play({ start: 0, length: 5 }, true));
    expect(sources).toEqual([]);

    const { result, unmount } = renderHook(() => useClipPreview(buffer));
    await act(() => result.current.play({ start: 0, length: 5 }, false));
    unmount();
    expect(sources[0]?.stop).toHaveBeenCalled();
  });
});
