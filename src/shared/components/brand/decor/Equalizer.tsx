import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

// Resting heights (%) and loop timings per bar, so the bars never move in step.
const BARS = [
  { height: 55, delay: 0, duration: 0.9 },
  { height: 90, delay: 0.25, duration: 1.15 },
  { height: 40, delay: 0.1, duration: 0.8 },
  { height: 75, delay: 0.35, duration: 1.3 },
  { height: 60, delay: 0.05, duration: 1 },
  { height: 85, delay: 0.3, duration: 0.95 },
  { height: 45, delay: 0.15, duration: 1.2 },
];

interface EqualizerProps extends ComponentProps<"span"> {
  /** How many bars, 1–7. */
  bars?: number;
}

/** Decorative equalizer bars. Loops in CSS; still under reduced motion. */
export function Equalizer({ bars = 5, className, ...props }: EqualizerProps) {
  return (
    <span aria-hidden="true" className={cn("inline-flex h-6 items-end gap-1", className)} {...props}>
      {BARS.slice(0, Math.min(Math.max(bars, 1), BARS.length)).map((bar, index) => (
        <span
          key={index}
          className="w-1 origin-bottom rounded-full bg-current motion-safe:animate-eq"
          style={{ height: `${bar.height}%`, animationDelay: `${bar.delay}s`, animationDuration: `${bar.duration}s` }}
        />
      ))}
    </span>
  );
}
