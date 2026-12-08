import { gsap } from "@/shared/lib/gsap";

export interface RevealOptions {
  /** Seconds before the first item starts. */
  delay?: number;
  /** Seconds between items. */
  stagger?: number;
  /** Start when the container scrolls into view instead of at once. */
  onScroll?: boolean;
}

/**
 * Shows a hidden `[data-motion]` container and lifts its items in from below with a soft blur, one after another.
 * Only transform, opacity and filter are animated.
 */
export function revealItems(container: Element, items: Element[], { delay = 0, stagger = 0.08, onScroll = true }: RevealOptions = {}) {
  const timeline = gsap.timeline({
    delay,
    scrollTrigger: onScroll ? { trigger: container, start: "top 88%", once: true } : undefined,
  });
  timeline.set(container, { autoAlpha: 1 });
  timeline.from(items, { y: 48, autoAlpha: 0, filter: "blur(10px)", duration: 1.1, ease: "expo.out", stagger, clearProps: "transform,filter" });
  return timeline;
}
