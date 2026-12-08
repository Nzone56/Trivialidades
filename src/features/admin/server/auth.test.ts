// @vitest-environment node
import { ADMIN_SIGN_IN_PATH } from "../lib/paths";

import { getAdmin, requireAdmin } from "./auth";

const getSession = vi.fn();
const requestHeaders = new Headers({ cookie: "better-auth.session_token=abc" });

vi.mock("@/shared/lib/auth/auth", () => ({ getAuth: () => ({ api: { getSession } }) }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const sessionFor = (role: string) => ({
  session: { id: "s1" },
  user: { id: "u1", name: "Papá", email: "admin@example.com", role, image: null },
});

afterEach(() => getSession.mockReset());

describe("getAdmin", () => {
  it("returns a narrow admin for an admin session, checked against the request headers", async () => {
    getSession.mockResolvedValue(sessionFor("admin"));
    await expect(getAdmin()).resolves.toEqual({ id: "u1", name: "Papá", email: "admin@example.com" });
    expect(getSession).toHaveBeenCalledWith({ headers: requestHeaders });
  });

  it.each([
    ["a player session", async () => sessionFor("player")],
    ["no session", async () => null],
    ["a failing session check", async () => Promise.reject(new Error("db down"))],
  ])("returns null for %s", async (_, impl) => {
    getSession.mockImplementation(impl);
    await expect(getAdmin()).resolves.toBeNull();
  });
});

describe("requireAdmin", () => {
  it("returns the admin", async () => {
    getSession.mockResolvedValue(sessionFor("admin"));
    await expect(requireAdmin()).resolves.toMatchObject({ id: "u1" });
  });

  it("redirects anyone else to the sign-in page", async () => {
    getSession.mockResolvedValue(sessionFor("player"));
    await expect(requireAdmin()).rejects.toThrow(`REDIRECT:${ADMIN_SIGN_IN_PATH}`);
  });
});
