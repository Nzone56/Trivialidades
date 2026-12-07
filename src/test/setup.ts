import "@testing-library/jest-dom/vitest";

// jsdom has no ResizeObserver; Radix measures some controls with it. A no-op is enough here.
if (typeof window !== "undefined" && !window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// jsdom has no matchMedia. Default: only reduced motion matches, so GSAP entrances are skipped and components render in
// their final state (mid-animation items are `visibility: hidden`, which would make role queries timing-dependent).
// Tests override it with vi.stubGlobal. Skipped in node-environment tests (`// @vitest-environment node`), which have no window.
if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
