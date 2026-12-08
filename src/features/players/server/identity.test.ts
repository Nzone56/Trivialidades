// @vitest-environment node
import { getPlayer } from "./identity";

const getSession = vi.fn();
const requestHeaders = new Headers({ cookie: "better-auth.session_token=abc" });

vi.mock("@/shared/lib/auth/auth", () => ({ getAuth: () => ({ api: { getSession } }) }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

afterEach(() => getSession.mockReset());

describe("getPlayer", () => {
  it("returns a narrow player for a guest session, checked against the request headers", async () => {
    getSession.mockResolvedValue({ session: { id: "s" }, user: { id: "u1", name: "Ana", email: "x@anonymous.invalid", isAnonymous: true, role: "player" } });
    await expect(getPlayer()).resolves.toEqual({ id: "u1", name: "Ana", isGuest: true });
    expect(getSession).toHaveBeenCalledWith({ headers: requestHeaders });
  });

  it("marks a Google player as not a guest", async () => {
    getSession.mockResolvedValue({ session: { id: "s" }, user: { id: "u2", name: "Ana Gómez", isAnonymous: false } });
    await expect(getPlayer()).resolves.toEqual({ id: "u2", name: "Ana Gómez", isGuest: false });
  });

  it.each([
    ["no session", async () => null],
    ["a failing session check", async () => Promise.reject(new Error("db down"))],
  ])("returns null for %s", async (_, impl) => {
    getSession.mockImplementation(impl);
    await expect(getPlayer()).resolves.toBeNull();
  });
});
