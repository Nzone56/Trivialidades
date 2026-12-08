import { TRANSITION_SECONDS } from "@/features/trivia/lib/customization";
import type { IntroEntrance, TransitionKind, TransitionSpeed } from "@/features/trivia/types/customization";
import { gsap } from "@/shared/lib/gsap";

type Vars = gsap.TweenVars;

/** Where the outgoing screen goes and where the incoming one comes from. Only transform, opacity and clip-path. */
const TRANSITIONS: Record<Exclude<TransitionKind, "none">, { out: Vars; in: Vars }> = {
  fade: { out: { autoAlpha: 0 }, in: { autoAlpha: 0 } },
  slide: { out: { xPercent: -30, autoAlpha: 0 }, in: { xPercent: 30, autoAlpha: 0 } },
  zoom: { out: { scale: 1.15, autoAlpha: 0 }, in: { scale: 0.85, autoAlpha: 0 } },
  flip: { out: { rotateY: -90, autoAlpha: 0 }, in: { rotateY: 90, autoAlpha: 0 } },
  curtain: { out: { clipPath: "inset(0% 0% 100% 0%)" }, in: { clipPath: "inset(100% 0% 0% 0%)" } },
};

const CLEAR = "transform,opacity,visibility,clipPath";
/** A screen at rest; every transition starts from it plus its own offset, whatever the screen carried before. */
const REST: Vars = { xPercent: 0, scale: 1, rotateY: 0, clipPath: "inset(0% 0% 0% 0%)" };

export interface ScreenTransitionOptions {
  kind: TransitionKind;
  speed: TransitionSpeed;
  /** `prefers-reduced-motion: reduce`: swap at once. */
  reducedMotion: boolean;
}

/**
 * Moves from one game screen to the next (question to question, question to results). The outgoing screen ends
 * hidden; the incoming one ends fully visible with its inline styles cleared. `none` and reduced motion swap at once.
 */
export function transitionScreens(outgoing: Element | null, incoming: Element, { kind, speed, reducedMotion }: ScreenTransitionOptions) {
  const timeline = gsap.timeline();
  if (kind === "none" || reducedMotion) {
    if (outgoing) timeline.set(outgoing, { autoAlpha: 0 });
    timeline.set(incoming, { autoAlpha: 1, clearProps: CLEAR });
    return timeline;
  }
  const { out, in: from } = TRANSITIONS[kind];
  const half = TRANSITION_SECONDS[speed] / 2;
  // Every kind ends with the old screen hidden (curtain only clips it). Hidden, its transform is dropped too, so a
  // screen shown again never starts from a leftover offset.
  if (outgoing) timeline.to(outgoing, { ...out, duration: half, ease: "power2.in" }).set(outgoing, { autoAlpha: 0, clearProps: "transform,clipPath" });
  timeline.fromTo(incoming, { ...REST, autoAlpha: 0, ...from }, { ...REST, autoAlpha: 1, duration: half, ease: "expo.out", clearProps: CLEAR });
  return timeline;
}

const ENTRANCES: Record<Exclude<IntroEntrance, "letters">, Vars> = {
  fade: { autoAlpha: 0 },
  rise: { y: 64, autoAlpha: 0 },
  zoom: { scale: 0.6, autoAlpha: 0 },
};

/**
 * The intro's entrance: its items (title, subtitle, images) arrive one after another. `letters` animates each
 * `chars` element (the caller splits the title with SplitText) and then the rest. Reduced motion shows everything.
 */
export function introEntrance(items: Element[], entrance: IntroEntrance, { reducedMotion, chars = [] }: { reducedMotion: boolean; chars?: Element[] }) {
  const timeline = gsap.timeline();
  if (reducedMotion) {
    timeline.set([...chars, ...items], { autoAlpha: 1, clearProps: "transform" });
    return timeline;
  }
  if (entrance === "letters") {
    if (chars.length > 0) timeline.from(chars, { yPercent: 110, autoAlpha: 0, duration: 0.7, ease: "expo.out", stagger: 0.03, clearProps: "transform" });
    if (items.length > 0) timeline.from(items, { y: 32, autoAlpha: 0, duration: 0.8, ease: "expo.out", stagger: 0.12, clearProps: "transform" }, "-=0.3");
    return timeline;
  }
  if (items.length > 0) timeline.from(items, { ...ENTRANCES[entrance], duration: 1, ease: "expo.out", stagger: 0.15, clearProps: "transform" });
  return timeline;
}
