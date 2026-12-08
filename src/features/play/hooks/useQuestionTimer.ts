import { useEffect, useRef, useState } from "react";

import { remainingMs, tickBetween } from "../lib/timer";

interface QuestionTimerOptions {
  /** Counts down while true. Stopped, the clock holds where it was. */
  running: boolean;
  /** One per question: a new key starts again from `offsetMs`. */
  runKey: string;
  timerMs: number;
  /** Time already spent (a resumed question). */
  offsetMs: number;
  onTick(second: number): void;
  onTimeUp(): void;
}

/**
 * A question's countdown, drawn every frame. The browser's clock only drives the display and the time-up call: the
 * server measures the real time of each answer. `onTimeUp` fires once per `runKey`.
 */
export function useQuestionTimer({ running, runKey, timerMs, offsetMs, onTick, onTimeUp }: QuestionTimerOptions): number {
  const [clock, setClock] = useState({ key: runKey, remaining: remainingMs(timerMs, offsetMs) });
  const callbacks = useRef({ onTick, onTimeUp });
  const firedFor = useRef<string | null>(null);

  useEffect(() => {
    callbacks.current = { onTick, onTimeUp };
  });

  useEffect(() => {
    if (!running) return;
    const startedAt = performance.now() - offsetMs;
    let last = remainingMs(timerMs, offsetMs);
    let frame = 0;
    const step = () => {
      const next = remainingMs(timerMs, performance.now() - startedAt);
      const tick = tickBetween(last, next);
      if (tick !== null) callbacks.current.onTick(tick);
      last = next;
      setClock({ key: runKey, remaining: next });
      if (next === 0) {
        if (firedFor.current !== runKey) {
          firedFor.current = runKey;
          callbacks.current.onTimeUp();
        }
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, runKey, timerMs, offsetMs]);

  return clock.key === runKey ? clock.remaining : remainingMs(timerMs, offsetMs);
}
