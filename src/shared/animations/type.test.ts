import { riseChars, scrubWords } from "./type";

function setup(count: number) {
  const container = document.createElement("p");
  const parts = Array.from({ length: count }, () => container.appendChild(document.createElement("span")));
  document.body.appendChild(container);
  return { container, parts };
}

describe("riseChars", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the container and brings every character to rest in its line", () => {
    const { container, parts } = setup(5);
    const timeline = riseChars(container, parts, { delay: 0.2 });
    expect(timeline.delay()).toBe(0.2);

    timeline.progress(0.001);
    expect(parts[4]?.style.transform).toContain("translate");

    timeline.progress(1);
    expect(container.style.opacity).toBe("1");
    for (const char of parts) expect(char.style.transform).toMatch(/^translate\(0(%|px)?, 0(%|px)?\)/);
  });
});

describe("scrubWords", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("dims every word first and ties the brightening to scroll, not to time", () => {
    const { container, parts } = setup(4);
    const tween = scrubWords(container, parts);
    // jsdom has no layout, so the trigger may already sit at its end: drive the tween by hand.
    expect(tween.scrollTrigger?.vars.scrub).toBeTruthy();

    tween.progress(0);
    for (const word of parts) expect(word.style.opacity).toBe("0.14");

    tween.progress(1);
    for (const word of parts) expect(word.style.opacity).toBe("1");
  });
});
