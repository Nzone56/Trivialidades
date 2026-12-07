import { TRANSITION_SECONDS } from "@/features/trivia/lib/customization";
import { TRANSITIONS } from "@/features/trivia/types/customization";

import { introEntrance, transitionScreens } from "./screens";

const element = () => document.body.appendChild(document.createElement("section"));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("transitionScreens", () => {
  it.each(TRANSITIONS.filter((kind) => kind !== "none"))("%s ends with the old screen hidden and the new one visible, styles cleared", (kind) => {
    const [outgoing, incoming] = [element(), element()];
    const timeline = transitionScreens(outgoing, incoming, { kind, speed: "normal", reducedMotion: false });
    expect(timeline.duration()).toBeCloseTo(TRANSITION_SECONDS.normal, 5);
    timeline.progress(1);
    expect(incoming.style.transform).toBe("");
    expect(incoming.style.opacity).toBe("");
    expect(incoming.style.clipPath).toBe("");
    expect(outgoing.style.opacity).toBe("0");
  });

  it("starts each screen from rest plus its own offset, never from a previous transition's leftovers", () => {
    const [a, b] = [element(), element()];
    transitionScreens(a, b, { kind: "slide", speed: "fast", reducedMotion: false }).progress(1);
    expect(a.style.transform).toBe("");
    const timeline = transitionScreens(b, a, { kind: "zoom", speed: "fast", reducedMotion: false });
    timeline.progress(0.51);
    expect(a.style.transform).not.toContain("-30%");
    timeline.progress(1);
    expect(a.style.transform).toBe("");
  });

  it("follows the speed", () => {
    const timeline = transitionScreens(element(), element(), { kind: "fade", speed: "slow", reducedMotion: false });
    expect(timeline.duration()).toBeCloseTo(TRANSITION_SECONDS.slow, 5);
  });

  it("works without an outgoing screen (the first question)", () => {
    const incoming = element();
    const timeline = transitionScreens(null, incoming, { kind: "slide", speed: "fast", reducedMotion: false });
    expect(timeline.duration()).toBeCloseTo(TRANSITION_SECONDS.fast / 2, 5);
  });

  it.each([
    ["none", false],
    ["zoom", true],
  ] as const)("swaps at once for %s (reduced motion: %s)", (kind, reducedMotion) => {
    const [outgoing, incoming] = [element(), element()];
    const timeline = transitionScreens(outgoing, incoming, { kind, speed: "slow", reducedMotion });
    expect(timeline.duration()).toBe(0);
    timeline.progress(1);
    expect(outgoing.style.opacity).toBe("0");
    expect(incoming.style.opacity).toBe("");
  });
});

describe("introEntrance", () => {
  it.each(["fade", "rise", "zoom"] as const)("%s staggers the items and ends with them visible", (entrance) => {
    const items = [element(), element(), element()];
    const timeline = introEntrance(items, entrance, { reducedMotion: false });
    expect(timeline.duration()).toBeCloseTo(1 + 0.3, 5);
    timeline.progress(1);
    for (const item of items) {
      expect(item.style.opacity).toBe("1");
      expect(item.style.transform).toBe("");
    }
  });

  it("animates the title's letters first, then the rest", () => {
    const chars = [element(), element()];
    const items = [element()];
    const timeline = introEntrance(items, "letters", { reducedMotion: false, chars });
    timeline.progress(0.05);
    expect(Number(items[0]?.style.opacity)).toBe(0);
    timeline.progress(1);
    expect([...chars, ...items].every((node) => node.style.opacity === "1")).toBe(true);
  });

  it("shows everything at once under reduced motion", () => {
    const items = [element()];
    const timeline = introEntrance(items, "letters", { reducedMotion: true, chars: [element()] });
    expect(timeline.duration()).toBe(0);
    timeline.progress(1);
    expect(items[0]?.style.opacity).toBe("1");
  });
});
