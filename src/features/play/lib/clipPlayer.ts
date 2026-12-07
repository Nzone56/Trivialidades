import { getAudioContext } from "@/features/media/lib/audioBrowser";
import { mediaUrl } from "@/features/media/lib/paths";

/**
 * The play screen's music: one `<audio>` element routed through the shared AudioContext, so muting works on iOS
 * (where an element's own volume is read-only). Browser-only and kept thin: component tests mock `useGameAudio`.
 */
export interface ClipPlayer {
  play(path: string): void;
  pause(): void;
  resume(): void;
  setMuted(muted: boolean): void;
  /** Asks the browser to fetch a clip ahead of time; media responses are cached for a year, so playing it later is instant. */
  preload(path: string): void;
  /** Calls `listener` when playback starts or stops. Returns the unsubscribe. */
  subscribe(listener: (isPlaying: boolean) => void): () => void;
}

/**
 * Must be called from a user gesture ("Comenzar"): it creates and resumes the AudioContext, which is what lets phones
 * play sound afterwards.
 */
export function createClipPlayer(): ClipPlayer {
  const context = getAudioContext();
  void context.resume();
  const element = new Audio();
  element.preload = "auto";
  let gain: GainNode | null = null;
  try {
    gain = context.createGain();
    context.createMediaElementSource(element).connect(gain).connect(context.destination);
  } catch {
    // No Web Audio routing: the element plays on its own and mutes with `muted`.
    gain = null;
  }
  const preloaded = new Map<string, HTMLAudioElement>();
  const listeners = new Set<(isPlaying: boolean) => void>();
  const emit = () => listeners.forEach((listener) => listener(!element.paused && !element.ended));
  element.addEventListener("play", emit);
  element.addEventListener("pause", emit);
  element.addEventListener("ended", emit);

  return {
    play(path) {
      void context.resume();
      const url = mediaUrl(path);
      if (!element.src.endsWith(url)) element.src = url;
      element.currentTime = 0;
      void element.play().catch(() => undefined);
    },
    pause() {
      element.pause();
    },
    resume() {
      if (element.src) void element.play().catch(() => undefined);
    },
    setMuted(muted) {
      if (gain) gain.gain.value = muted ? 0 : 1;
      else element.muted = muted;
    },
    preload(path) {
      if (preloaded.has(path)) return;
      const next = new Audio();
      next.preload = "auto";
      next.src = mediaUrl(path);
      preloaded.set(path, next);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
