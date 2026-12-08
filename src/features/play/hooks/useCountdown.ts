import { useEffect, useRef, useState } from "react";

/**
 * Whole seconds left of a short wait (the 3-2-1, the options delay, the intro). Give each wait its own `runKey`: a new
 * key starts again from `seconds`.
 * Calls `onDone` once when it reaches zero; a wait of 0 s finishes on the next tick.
 */
export function useCountdown(seconds: number, active: boolean, runKey: string, onDone: () => void): number {
  const [state, setState] = useState({ key: runKey, left: seconds });
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!active) return;
    let left = seconds;
    if (left <= 0) {
      const timeout = window.setTimeout(() => done.current(), 0);
      return () => window.clearTimeout(timeout);
    }
    const interval = window.setInterval(() => {
      left -= 1;
      setState({ key: runKey, left });
      if (left <= 0) {
        window.clearInterval(interval);
        done.current();
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [active, runKey, seconds]);

  return state.key === runKey ? state.left : seconds;
}
