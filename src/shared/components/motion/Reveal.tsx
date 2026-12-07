"use client";

import { useRef, type ReactNode } from "react";

import { revealItems, type RevealOptions } from "@/shared/animations/reveal";
import { useGSAP } from "@/shared/lib/gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";

interface RevealProps extends RevealOptions {
  children: ReactNode;
  className?: string;
  /** Which descendants rise in, as a selector. Default: the direct children. */
  items?: string;
}

/** Lifts its items in on mount (or when scrolled into view). Under reduced motion it renders them as they are. */
export function Reveal({ children, className, items = ":scope > *", delay, stagger, onScroll }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const container = ref.current;
      if (!container || prefersReducedMotion()) return;
      revealItems(container, Array.from(container.querySelectorAll(items)), { delay, stagger, onScroll });
    },
    { scope: ref }
  );

  return (
    <div ref={ref} data-motion="reveal" className={className}>
      {children}
    </div>
  );
}
