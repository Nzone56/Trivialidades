import { revealItems } from "./reveal";

function setup(count = 3) {
  const container = document.createElement("div");
  const items = Array.from({ length: count }, () => container.appendChild(document.createElement("p")));
  document.body.appendChild(container);
  return { container, items };
}

describe("revealItems", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("starts with the items hidden and ends with the container and every item fully visible, transforms cleared", () => {
    const { container, items } = setup();
    const timeline = revealItems(container, items, { onScroll: false });

    timeline.progress(0.001);
    expect(Number(items[2]?.style.opacity)).toBeLessThan(1);

    timeline.progress(1);
    expect(container.style.opacity).toBe("1");
    for (const item of items) {
      expect(item.style.opacity).toBe("1");
      expect(item.style.transform).toBe("");
      expect(item.style.filter).toBe("");
    }
  });

  it("staggers the items and honors the delay", () => {
    const { container, items } = setup(4);
    const timeline = revealItems(container, items, { onScroll: false, stagger: 0.2, delay: 0.5 });
    expect(timeline.delay()).toBe(0.5);
    // 1.1 s per item, the last one starting 3 × 0.2 s later.
    expect(timeline.duration()).toBeCloseTo(1.1 + 0.6, 5);
  });

  it("waits for the container to scroll into view unless told to start at once", () => {
    const { container, items } = setup();
    expect(revealItems(container, items).scrollTrigger).toBeDefined();
    expect(revealItems(container, items, { onScroll: false }).scrollTrigger).toBeUndefined();
  });
});
