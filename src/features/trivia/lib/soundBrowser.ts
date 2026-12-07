import { getAudioContext } from "@/features/media/lib/audioBrowser";
import { mediaUrl } from "@/features/media/lib/paths";

import type { SoundSource } from "../types/customization";

import { BUILTIN_SOUNDS, type SynthSpec } from "./sounds";

/**
 * Plays sounds through the shared AudioContext. Browser-only and kept thin, so tests stub it with `vi.mock`
 * (jsdom has no Web Audio).
 */

/** Renders a built-in sound: each note an oscillator with a short attack and an exponential release. */
export function playSynth(spec: SynthSpec, volume: number): void {
  const context = getAudioContext();
  void context.resume();
  const now = context.currentTime;
  for (const note of spec.notes) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = spec.wave;
    oscillator.frequency.setValueAtTime(note.frequency, now + note.start);
    if (note.slideTo) oscillator.frequency.exponentialRampToValueAtTime(note.slideTo, now + note.start + note.duration);
    const peak = Math.max(0.0001, volume * (note.gain ?? 0.6));
    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(peak, now + note.start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + note.start);
    oscillator.stop(now + note.start + note.duration + 0.05);
  }
}

/** Plays an uploaded sound file at a volume. */
export function playUrl(url: string, volume: number): void {
  const audio = new Audio(url);
  audio.volume = Math.min(1, Math.max(0, volume));
  void audio.play().catch(() => undefined);
}

/** Plays a sound setting's source: a built-in synth or the uploaded file. */
export function playSound(source: SoundSource, volume: number): void {
  if (source.kind === "builtin") playSynth(BUILTIN_SOUNDS[source.id], volume);
  else playUrl(mediaUrl(source.path), volume);
}
