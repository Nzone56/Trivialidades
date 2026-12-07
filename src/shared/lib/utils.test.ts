import { cn } from "./utils";

describe("cn", () => {
  it("joins classes, drops falsy values and lets later Tailwind classes win", () => {
    expect(cn("px-2", false && "hidden", undefined, "px-4", "py-1")).toBe("px-4 py-1");
  });

  it("treats the brand display sizes as font sizes, so a text color doesn't drop them", () => {
    expect(cn("text-display", "text-primary")).toBe("text-display text-primary");
    expect(cn("text-headline text-statement")).toBe("text-statement");
    expect(cn("text-headline", "text-sm")).toBe("text-sm");
  });
});
