// @vitest-environment node
import { eq } from "drizzle-orm";

import { adminLoginAttempts, user } from "@/shared/lib/db/schema";
import { resetServerEnvForTests } from "@/shared/lib/env";
import { createTestDb, TEST_ENV, type TestDb } from "@/test/db";

import { PLAYERS_COPY } from "../copy";

import { continueWithGoogle, setNickname, signInAsGuest, signOutPlayer } from "./actions";
import { GUEST_GLOBAL_KEY, MAX_GOOGLE_STARTS, MAX_GUEST_SIGN_INS } from "./throttle";

let db: TestDb;
let cleanup: () => void;
const api = { getSession: vi.fn(), signInAnonymous: vi.fn(), signInSocial: vi.fn(), linkSocialAccount: vi.fn(), revokeSessions: vi.fn(), signOut: vi.fn() };
const requestHeaders = new Headers({ "x-real-ip": "198.51.100.7" });

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/shared/lib/auth/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib/auth/auth")>()),
  getAuth: () => ({ api }),
}));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const GENERIC = { ok: false, error: PLAYERS_COPY.identity.genericError };
const GOOGLE_ERROR = { ok: false, error: PLAYERS_COPY.identity.googleError };
const GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=abc";

const session = (id: string, isAnonymous: boolean) => ({ session: { id: "s" }, user: { id, name: "x", isAnonymous } });
const nameOf = async (id: string) => (await db.select({ name: user.name }).from(user).where(eq(user.id, id)))[0]?.name;

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
  resetServerEnvForTests();
  await db.insert(user).values([
    { id: "guest", email: "guest@anonymous.invalid", name: "Invitado", isAnonymous: true },
    { id: "google", email: "ana@example.com", name: "Ana Gómez" },
  ]);
  api.getSession.mockResolvedValue(null);
  // Like Better Auth: creates the anonymous user and returns it.
  api.signInAnonymous.mockImplementation(async () => {
    await db.insert(user).values({ id: "new-guest", email: "new@anonymous.invalid", name: "Invitado", isAnonymous: true });
    return { token: "t", user: { id: "new-guest" } };
  });
  api.signInSocial.mockResolvedValue({ url: GOOGLE_URL, redirect: false });
  api.linkSocialAccount.mockResolvedValue({ url: GOOGLE_URL, redirect: false });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  resetServerEnvForTests();
  vi.clearAllMocks();
});

describe("signInAsGuest", () => {
  it("creates an anonymous user with the request headers and names it with the normalized nickname", async () => {
    await expect(signInAsGuest({ nickname: "  Ana   María " })).resolves.toEqual({ ok: true, name: "Ana María" });
    expect(api.signInAnonymous).toHaveBeenCalledWith({ headers: requestHeaders });
    expect(await nameOf("new-guest")).toBe("Ana María");
  });

  it.each([
    ["1 character", "A", PLAYERS_COPY.nickname.tooShort],
    ["21 characters", "a".repeat(21), PLAYERS_COPY.nickname.tooLong],
    ["a blocked word", "M1erda", PLAYERS_COPY.nickname.profane],
  ])("refuses %s server-side without creating a user", async (_, nickname, error) => {
    await expect(signInAsGuest({ nickname })).resolves.toEqual({ ok: false, error });
    expect(api.signInAnonymous).not.toHaveBeenCalled();
  });

  it("refuses malformed input with the generic error", async () => {
    await expect(signInAsGuest("Ana")).resolves.toEqual({ ok: false, error: expect.any(String) });
    expect(api.signInAnonymous).not.toHaveBeenCalled();
  });

  it("only renames a visitor who already has a session", async () => {
    api.getSession.mockResolvedValue(session("guest", true));
    await expect(signInAsGuest({ nickname: "Pepe" })).resolves.toEqual({ ok: true, name: "Pepe" });
    expect(api.signInAnonymous).not.toHaveBeenCalled();
    expect(await nameOf("guest")).toBe("Pepe");
  });

  it(`refuses new guest ${MAX_GUEST_SIGN_INS + 1} from one visitor in the window`, async () => {
    api.signInAnonymous.mockResolvedValue({ token: "t", user: { id: "guest" } });
    for (let i = 0; i < MAX_GUEST_SIGN_INS; i++) await expect(signInAsGuest({ nickname: "Pepe" })).resolves.toMatchObject({ ok: true });
    api.signInAnonymous.mockClear();
    await expect(signInAsGuest({ nickname: "Pepe" })).resolves.toEqual(GENERIC);
    expect(api.signInAnonymous).not.toHaveBeenCalled();
    // The throttle stores keyed hashes, never the IP.
    const keys = (await db.select().from(adminLoginAttempts)).map((row) => row.visitorKey);
    expect(keys.every((key) => !key.includes("198.51.100.7"))).toBe(true);
  });

  it("doesn't count a visitor's refused attempts toward the global cap", async () => {
    api.signInAnonymous.mockResolvedValue({ token: "t", user: { id: "guest" } });
    for (let i = 0; i < MAX_GUEST_SIGN_INS + 5; i++) await signInAsGuest({ nickname: "Pepe" });
    const globalRows = (await db.select().from(adminLoginAttempts)).filter((row) => row.visitorKey === GUEST_GLOBAL_KEY);
    expect(globalRows).toHaveLength(MAX_GUEST_SIGN_INS);
  });

  it("fails closed when Better Auth throws", async () => {
    api.signInAnonymous.mockRejectedValue(new Error("db down"));
    await expect(signInAsGuest({ nickname: "Pepe" })).resolves.toEqual(GENERIC);
  });
});

describe("setNickname", () => {
  it("renames only the signed-in player's own row", async () => {
    api.getSession.mockResolvedValue(session("google", false));
    await expect(setNickname({ nickname: "Anita" })).resolves.toEqual({ ok: true, name: "Anita" });
    expect(await nameOf("google")).toBe("Anita");
    expect(await nameOf("guest")).toBe("Invitado");
  });

  it("refuses without a session", async () => {
    await expect(setNickname({ nickname: "Anita" })).resolves.toEqual(GENERIC);
  });

  it("refuses an invalid nickname before touching the database", async () => {
    api.getSession.mockResolvedValue(session("google", false));
    await expect(setNickname({ nickname: "x" })).resolves.toEqual({ ok: false, error: PLAYERS_COPY.nickname.tooShort });
    expect(await nameOf("google")).toBe("Ana Gómez");
  });
});

describe("continueWithGoogle", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
    resetServerEnvForTests();
  });

  const expectedBody = {
    provider: "google",
    callbackURL: "/ingresar/continuar?destino=%2Ftrivias%2Frock%2Fjugar",
    errorCallbackURL: "/ingresar/continuar?destino=%2Ftrivias%2Frock%2Fjugar",
    disableRedirect: true,
  };

  it("signs a new visitor in and redirects to Google", async () => {
    await expect(continueWithGoogle("/trivias/rock/jugar")).rejects.toThrow(`REDIRECT:${GOOGLE_URL}`);
    expect(api.signInSocial).toHaveBeenCalledWith({ body: expectedBody, headers: requestHeaders });
    expect(api.linkSocialAccount).not.toHaveBeenCalled();
  });

  it("links Google to a guest, so the guest keeps their user id", async () => {
    api.getSession.mockResolvedValue(session("guest", true));
    await expect(continueWithGoogle("/trivias/rock/jugar")).rejects.toThrow(`REDIRECT:${GOOGLE_URL}`);
    expect(api.linkSocialAccount).toHaveBeenCalledWith({ body: expectedBody, headers: requestHeaders });
    expect(api.signInSocial).not.toHaveBeenCalled();
  });

  it("never returns to another site", async () => {
    await expect(continueWithGoogle("https://evil.example")).rejects.toThrow("REDIRECT:");
    expect(api.signInSocial).toHaveBeenCalledWith({
      body: expect.objectContaining({ callbackURL: "/ingresar/continuar", errorCallbackURL: "/ingresar/continuar" }),
      headers: requestHeaders,
    });
  });

  it("refuses a provider URL that isn't Google's", async () => {
    api.signInSocial.mockResolvedValue({ url: "https://evil.example/", redirect: false });
    await expect(continueWithGoogle("/")).resolves.toEqual(GOOGLE_ERROR);
  });

  it("refuses when Google isn't configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    resetServerEnvForTests();
    await expect(continueWithGoogle("/")).resolves.toEqual(GOOGLE_ERROR);
    expect(api.signInSocial).not.toHaveBeenCalled();
  });

  it(`refuses Google start ${MAX_GOOGLE_STARTS + 1} from one visitor in the window`, async () => {
    for (let i = 0; i < MAX_GOOGLE_STARTS; i++) await expect(continueWithGoogle("/")).rejects.toThrow("REDIRECT:");
    api.signInSocial.mockClear();
    await expect(continueWithGoogle("/")).resolves.toEqual(GOOGLE_ERROR);
    expect(api.signInSocial).not.toHaveBeenCalled();
  });

  it("returns the Google error when Better Auth throws", async () => {
    api.signInSocial.mockRejectedValue(new Error("provider not found"));
    await expect(continueWithGoogle("/")).resolves.toEqual(GOOGLE_ERROR);
  });
});

describe("signOutPlayer", () => {
  it("revokes every session, clears the cookie and returns to the identity step", async () => {
    await expect(signOutPlayer("/trivias/rock/jugar")).rejects.toThrow("REDIRECT:/ingresar?destino=%2Ftrivias%2Frock%2Fjugar");
    expect(api.revokeSessions).toHaveBeenCalledWith({ headers: requestHeaders });
    expect(api.signOut).toHaveBeenCalledWith({ headers: requestHeaders });
  });

  it("still redirects when there is no session", async () => {
    api.revokeSessions.mockRejectedValue(new Error("unauthorized"));
    api.signOut.mockRejectedValue(new Error("unauthorized"));
    await expect(signOutPlayer("//evil.example")).rejects.toThrow("REDIRECT:/ingresar");
  });
});
