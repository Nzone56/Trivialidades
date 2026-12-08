import type { CSSProperties, ReactNode } from "react";

import { themeToCssVars } from "@/features/trivia/lib/themeToCssVars";
import type { Theme } from "@/features/trivia/types/customization";
import { cn } from "@/shared/lib/utils";

interface PlayStageProps {
  theme: Theme;
  header: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * The play screen's frame: the trivia's theme as CSS variables on one full-height container, its background (with the
 * animated pattern, CSS-only and off under reduced motion), and a header above the current screen.
 */
export function PlayStage({ theme, header, children, className }: PlayStageProps) {
  const vars = themeToCssVars(theme) as CSSProperties;
  return (
    <div
      style={vars}
      className={cn(
        "relative isolate flex min-h-dvh w-full flex-1 flex-col overflow-x-clip bg-(--t-bg-color) bg-(image:--t-bg-image) bg-(size:--t-bg-size) bg-center font-(family-name:--t-font-body) text-(--t-text)",
        className
      )}
    >
      {theme.background.kind === "pattern" && theme.background.animated && (
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-(image:--t-bg-image) bg-(size:--t-bg-size) motion-safe:animate-bg-pan" />
      )}
      {header}
      <div className="relative flex flex-1 flex-col" style={{ perspective: 1200 }}>
        {children}
      </div>
    </div>
  );
}
