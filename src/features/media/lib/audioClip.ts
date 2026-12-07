/** Clip rules (CLAUDE.md §4): 24 s by default, 5–45 s allowed. Seconds. */
export const CLIP_DEFAULT_SECONDS = 24;
export const CLIP_MIN_SECONDS = 5;
export const CLIP_MAX_SECONDS = 45;
/** Fade in/out at the clip's edges, when on. */
export const CLIP_FADE_SECONDS = 0.5;
/** Source songs above this are refused before decoding (they would only waste memory: only the clip is kept). */
export const SOURCE_MAX_BYTES = 50 * 1024 * 1024;
export const CLIP_KBPS = 128;

export interface ClipRange {
  /** Seconds from the start of the song. */
  start: number;
  /** Seconds. */
  length: number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** True when the song is long enough for the shortest clip. */
export function canClip(durationSeconds: number): boolean {
  return durationSeconds >= CLIP_MIN_SECONDS;
}

/**
 * Keeps a range valid: 5–45 s long (never longer than the song) and inside the song. Values are rounded to
 * tenths of a second, the precision of the controls. Assumes `canClip(duration)`.
 */
export function clampClip(range: ClipRange, durationSeconds: number): ClipRange {
  const maxLength = Math.min(CLIP_MAX_SECONDS, Math.floor(durationSeconds * 10) / 10);
  const length = round1(Math.min(maxLength, Math.max(CLIP_MIN_SECONDS, Number.isFinite(range.length) ? range.length : CLIP_DEFAULT_SECONDS)));
  const maxStart = Math.max(0, Math.floor((durationSeconds - length) * 10) / 10);
  const start = round1(Math.min(maxStart, Math.max(0, Number.isFinite(range.start) ? range.start : 0)));
  return { start, length };
}

/** The range a freshly picked song starts with: the first 24 s (or the whole song when shorter). */
export function defaultClip(durationSeconds: number): ClipRange {
  return clampClip({ start: 0, length: CLIP_DEFAULT_SECONDS }, durationSeconds);
}

/**
 * Loudness per bucket (0–1), the max absolute sample across channels, for drawing the waveform. Each bucket reads a
 * bounded number of samples, so a 10-minute song stays cheap.
 */
export function computePeaks(channels: readonly Float32Array[], buckets: number): number[] {
  const length = channels[0]?.length ?? 0;
  if (length === 0 || buckets <= 0) return [];
  const size = length / buckets;
  const stride = Math.max(1, Math.floor(size / 256));
  const peaks: number[] = [];
  for (let bucket = 0; bucket < buckets; bucket++) {
    const from = Math.floor(bucket * size);
    const to = Math.min(length, Math.max(from + 1, Math.floor((bucket + 1) * size)));
    let peak = 0;
    for (const channel of channels) {
      for (let index = from; index < to; index += stride) {
        const value = Math.abs(channel[index] ?? 0);
        if (value > peak) peak = value;
      }
    }
    peaks.push(Math.min(1, peak));
  }
  return peaks;
}

/** Gain (0–1) of sample `index` of `total`, with a linear fade of `fadeSamples` at both edges. */
export function fadeGain(index: number, total: number, fadeSamples: number): number {
  if (fadeSamples <= 0) return 1;
  const fromEdge = Math.min(index, total - 1 - index);
  return fromEdge >= fadeSamples ? 1 : Math.max(0, fromEdge / fadeSamples);
}

/** Copies the clip's samples out of each channel, applying the fade. The song's buffers are never changed. */
export function sliceClip(channels: readonly Float32Array[], sampleRate: number, range: ClipRange, fade: boolean): Float32Array[] {
  const from = Math.round(range.start * sampleRate);
  const total = Math.round(range.length * sampleRate);
  const fadeSamples = fade ? Math.min(Math.round(CLIP_FADE_SECONDS * sampleRate), Math.floor(total / 2)) : 0;
  return channels.map((channel) => {
    const clip = channel.slice(from, from + total);
    if (fadeSamples > 0) for (let index = 0; index < clip.length; index++) clip[index] = (clip[index] ?? 0) * fadeGain(index, clip.length, fadeSamples);
    return clip;
  });
}

/** 83.4 → "1:23.4". */
export function formatClipTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = (safe - minutes * 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${rest}`;
}
