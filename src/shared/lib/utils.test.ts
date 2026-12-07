import { cn } from "./utils";

describe("cn", () => {
  it("joins classes, drops falsy values and lets later Tailwind classes win", () => {
    expect(cn("px-2", false && "hidden", undefined, "px-4", "py-1")).toBe("px-4 py-1");
  });
});
