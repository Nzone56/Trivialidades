import { renderHook } from "@testing-library/react";

import { useUnsavedChangesWarning } from "./useUnsavedChangesWarning";

const MESSAGE = "¿Salir?";

function link(href: string, attributes: Record<string, string> = {}) {
  const anchor = document.createElement("a");
  anchor.href = href;
  for (const [name, value] of Object.entries(attributes)) anchor.setAttribute(name, value);
  anchor.textContent = "ir";
  document.body.append(anchor);
  return anchor;
}

/** Dispatches a click and reports whether something cancelled it. */
function click(target: Element, init: MouseEventInit = {}) {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

const confirm = vi.fn<(message?: string) => boolean>();

beforeEach(() => {
  vi.stubGlobal("confirm", confirm);
  // jsdom can't navigate; stop the default action after the hook had its say.
  document.addEventListener("click", stopNavigation);
});

afterEach(() => {
  document.removeEventListener("click", stopNavigation);
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  confirm.mockReset();
});

let lastPrevented = false;
function stopNavigation(event: MouseEvent) {
  lastPrevented = event.defaultPrevented;
  event.preventDefault();
}

describe("useUnsavedChangesWarning", () => {
  it("asks before an in-app link navigates, and blocks it when the admin stays", () => {
    renderHook(() => useUnsavedChangesWarning(true, MESSAGE));
    confirm.mockReturnValueOnce(false);
    lastPrevented = true;
    // Blocked: cancelled, and the click never reaches later listeners (Next's <Link> handler).
    expect(click(link("/admin"))).toBe(true);
    expect(confirm).toHaveBeenCalledWith(MESSAGE);

    confirm.mockReturnValueOnce(true);
    lastPrevented = true;
    click(link("/admin"));
    expect(lastPrevented).toBe(false);
  });

  it.each([
    ["an external link", () => click(link("https://example.com/"))],
    ["a new-tab link", () => click(link("/admin", { target: "_blank" }))],
    ["a download link", () => click(link("/file", { download: "" }))],
    ["a modified click", () => click(link("/admin"), { ctrlKey: true })],
    ["a middle click", () => click(link("/admin"), { button: 1 })],
    ["a hash link on this page", () => click(link("#preguntas"))],
    ["a click outside links", () => click(document.body)],
  ])("ignores %s", (_, act) => {
    renderHook(() => useUnsavedChangesWarning(true, MESSAGE));
    act();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("asks the browser to confirm closing or reloading the tab", () => {
    renderHook(() => useUnsavedChangesWarning(true, MESSAGE));
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("does nothing when there are no changes, and stops once they are saved", () => {
    const { rerender } = renderHook(({ dirty }) => useUnsavedChangesWarning(dirty, MESSAGE), { initialProps: { dirty: false } });
    click(link("/admin"));
    expect(confirm).not.toHaveBeenCalled();

    rerender({ dirty: true });
    rerender({ dirty: false });
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    click(link("/admin"));
    expect(confirm).not.toHaveBeenCalled();
  });
});
