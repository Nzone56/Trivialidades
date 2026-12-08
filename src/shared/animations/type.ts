import { gsap } from "@/shared/lib/gsap";

/** Characters rise out of their (masked) lines with a slight tilt: the display headings' entrance. */
export function riseChars(container: Element, chars: Element[], { delay = 0 }: { delay?: number } = {}) {
  const timeline = gsap.timeline({ delay });
  timeline.set(container, { autoAlpha: 1 });
  timeline.from(chars, { yPercent: 115, rotate: 8, duration: 1.25, ease: "expo.out", stagger: 0.035 });
  return timeline;
}

/** Words go from faint to full as the paragraph scrolls through the viewport (scrubbed, not timed). */
export function scrubWords(container: Element, words: Element[]) {
  return gsap.fromTo(
    words,
    { opacity: 0.14 },
    { opacity: 1, ease: "none", stagger: 0.1, scrollTrigger: { trigger: container, start: "top 82%", end: "bottom 42%", scrub: 0.6 } }
  );
}
