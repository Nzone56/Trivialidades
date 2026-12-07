import type { BuiltinSoundId } from "../types/customization";

/**
 * The built-in sounds, synthesized in the browser with the Web Audio API: no audio files to host and no licenses to
 * track. Each is a few oscillator notes; `playSynth` in `soundBrowser.ts` renders it.
 */
export interface SynthNote {
  /** Hz. */
  frequency: number;
  /** Seconds from the sound's start. */
  start: number;
  /** Seconds. */
  duration: number;
  /** 0–1, before the sound's volume. */
  gain?: number;
  /** Glide to this frequency by the end of the note. */
  slideTo?: number;
}

export interface SynthSpec {
  wave: OscillatorType;
  notes: SynthNote[];
}

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;

export const BUILTIN_SOUNDS: Record<BuiltinSoundId, SynthSpec> = {
  "tick-wood": { wave: "triangle", notes: [{ frequency: 1400, start: 0, duration: 0.05, gain: 0.9 }] },
  "tick-beep": { wave: "square", notes: [{ frequency: 880, start: 0, duration: 0.08, gain: 0.35 }] },
  chime: {
    wave: "sine",
    notes: [
      { frequency: E5, start: 0, duration: 0.35 },
      { frequency: C6, start: 0.09, duration: 0.5 },
    ],
  },
  arpeggio: {
    wave: "triangle",
    notes: [
      { frequency: C5, start: 0, duration: 0.14 },
      { frequency: E5, start: 0.08, duration: 0.14 },
      { frequency: G5, start: 0.16, duration: 0.14 },
      { frequency: C6, start: 0.24, duration: 0.35 },
    ],
  },
  coin: {
    wave: "square",
    notes: [
      { frequency: 988, start: 0, duration: 0.08, gain: 0.35 },
      { frequency: 1319, start: 0.08, duration: 0.3, gain: 0.35 },
    ],
  },
  buzz: { wave: "sawtooth", notes: [{ frequency: 140, start: 0, duration: 0.4, gain: 0.45 }] },
  thud: { wave: "sine", notes: [{ frequency: 180, start: 0, duration: 0.3, slideTo: 60 }] },
  descend: {
    wave: "triangle",
    notes: [
      { frequency: G5, start: 0, duration: 0.15 },
      { frequency: E5, start: 0.13, duration: 0.15 },
      { frequency: C5, start: 0.26, duration: 0.3 },
    ],
  },
  gong: {
    wave: "sine",
    notes: [
      { frequency: 196, start: 0, duration: 1.6 },
      { frequency: 293.7, start: 0, duration: 1.2, gain: 0.4 },
    ],
  },
  alarm: {
    wave: "square",
    notes: [
      { frequency: 880, start: 0, duration: 0.12, gain: 0.3 },
      { frequency: 660, start: 0.15, duration: 0.12, gain: 0.3 },
      { frequency: 880, start: 0.3, duration: 0.12, gain: 0.3 },
    ],
  },
  fanfare: {
    wave: "sawtooth",
    notes: [
      { frequency: C5, start: 0, duration: 0.14, gain: 0.3 },
      { frequency: C5, start: 0.16, duration: 0.14, gain: 0.3 },
      { frequency: E5, start: 0.32, duration: 0.14, gain: 0.3 },
      { frequency: G5, start: 0.48, duration: 0.6, gain: 0.3 },
    ],
  },
  sparkle: {
    wave: "sine",
    notes: [1568, 2093, 1760, 2349, 2637].map((frequency, index) => ({ frequency, start: index * 0.07, duration: 0.25, gain: 0.5 })),
  },
};

/** Seconds until the last note ends. */
export function synthDuration(spec: SynthSpec): number {
  return Math.max(...spec.notes.map((note) => note.start + note.duration));
}
