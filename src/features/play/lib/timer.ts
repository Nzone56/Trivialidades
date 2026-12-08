/** The countdown tick plays during the last seconds of a question. */
export const TICK_SECONDS = 5;

/** Milliseconds left on a timer, never below zero. */
export function remainingMs(timerMs: number, elapsedMs: number): number {
  return Math.max(0, timerMs - elapsedMs);
}

/** Whole seconds shown on the clock: 4.2 s left reads "5", the way a countdown does. */
export function secondsLeft(remaining: number): number {
  return Math.ceil(remaining / 1000);
}

/**
 * The second to tick for when the clock moved from `before` to `after` ms remaining, or null. Ticks once per whole second
 * in the last `TICK_SECONDS`, so a slow frame never doubles a tick (a frame that skips a second ticks the newest one).
 */
export function tickBetween(before: number, after: number): number | null {
  const from = secondsLeft(before);
  const to = secondsLeft(after);
  if (to >= from || to <= 0 || to > TICK_SECONDS) return null;
  return to;
}

/** The timer bar's fill, 1 (full) to 0 (empty). */
export function timerFraction(remaining: number, timerMs: number): number {
  return timerMs <= 0 ? 0 : Math.min(1, Math.max(0, remaining / timerMs));
}
