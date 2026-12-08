"use client";

import { useRef, type ComponentProps, type RefObject } from "react";

import { riseChars } from "@/shared/animations/type";
import { SplitText, useGSAP } from "@/shared/lib/gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";

type SplitTag = "h1" | "h2" | "h3" | "p" | "span" | "div";

interface SplitRevealProps extends Omit<ComponentProps<"div">, "ref"> {
  as?: SplitTag;
  /** Seconds before the first character rises. */
  delay?: number;
}

/** Display text whose characters rise out of their lines on mount. Re-splits when fonts load or the width changes. */
export function SplitReveal({ as = "div", delay, children, ...props }: SplitRevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const element = ref.current;
      if (!element || prefersReducedMotion()) return;
      SplitText.create(element, {
        type: "lines,chars",
        mask: "lines",
        autoSplit: true,
        onSplit: (self) => riseChars(element, self.chars, { delay }),
      });
    },
    { scope: ref }
  );

  // One element type at runtime; typed as a div so the shared props and ref line up.
  const Tag = as as "div";
  return (
    <Tag ref={ref as RefObject<HTMLDivElement>} data-motion="split" {...props}>
      {children}
    </Tag>
  );
}
