// @vitest-environment node
import { adminLoginAttempts, user } from "@/shared/lib/db/schema";
import { resetServerEnvForTests } from "@/shared/lib/env";
import { createTestDb, TEST_ENV, type TestDb } from "@/test/db";

import { ADMIN_COPY } from "../copy";
import { ADMIN_HOME_PATH, ADMIN_SIGN_IN_PATH } from "../lib/paths";

import { devSignIn, signIn, signOut } from "./actions";
import { GLOBAL_KEY, MAX_ATTEMPTS } from "./throttle";

let db: TestDb;
let cleanup: () => void;
const api = { signInEmail: vi.fn(), revokeSessions: vi.fn(), signOut: vi.fn() };
const requestHeaders = new Headers({ "x-real-ip": "198.51.100.4" });

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/shared/lib/auth/auth", () => ({ getAuth: () => ({ api }) }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
const hashPassword = vi.fn<(password: string) => Promise<string>>(async () => "hash");
vi.mock("better-auth/crypto", () => ({ hashPassword: (password: string) => hashPassword(password) }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const ADMIN = { email: "admin@example.com", password: "correct horse battery" };
const FAILURE = { ok: false, error: ADMIN_COPY.signIn.genericError };

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
  resetServerEnvForTests();
  await db.insert(user).values([
    { id: "admin", email: ADMIN.email, name: "Papá", role: "admin" },
    { id: "player", email: "player@example.com", name: "Jugador", role: "player" },
  ]);
  // Real Better Auth rejects a wrong password by throwing; accept only the admin's.
  api.signInEmail.mockImplementation(async ({ body }: { body: typeof ADMIN }) => {
    if (body.email !== ADMIN.email || body.password !== ADMIN.password) throw new Error("INVALID_EMAIL_OR_PASSWORD");
    return { token: "t", user: { id: "admin" } };
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  resetServerEnvForTests();
  vi.clearAllMocks();
});

describe("signIn", () => {
  it("signs the admin in with the request headers and redirects to the panel", async () => {
    await expect(signIn({ ...ADMIN, email: "Admin@Example.com" })).rejects.toThrow(`REDIRECT:${ADMIN_HOME_PATH}`);
    expect(api.signInEmail).toHaveBeenCalledWith({ body: { ...ADMIN, rememberMe: true }, headers: requestHeaders });
    // A successful sign-in clears the visitor's attempts; only the global counter (which decays on its own) remains.
    expect((await db.select().from(adminLoginAttempts)).map((row) => row.visitorKey)).toEqual([GLOBAL_KEY]);
  });

  it.each([
    ["invalid input", { email: "nope", password: "" }],
    ["a non-object input", "admin@example.com"],
    ["a wrong password", { ...ADMIN, password: "wrong password" }],
    ["an unknown email", { email: "nobody@example.com", password: ADMIN.password }],
  ])("returns the generic error for %s", async (_, input) => {
    await expect(signIn(input)).resolves.toEqual(FAILURE);
  });

  it("refuses a non-admin account without trying its password, spending a hash so timing matches", async () => {
    await expect(signIn({ email: "player@example.com", password: "whatever" })).resolves.toEqual(FAILURE);
    expect(api.signInEmail).not.toHaveBeenCalled();
    expect(hashPassword).toHaveBeenCalledWith("whatever");
  });

  it(`refuses attempt ${MAX_ATTEMPTS + 1} in the window, even with the right password`, async () => {
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      await expect(signIn({ ...ADMIN, password: "wrong password" })).resolves.toEqual(FAILURE);
    }
    api.signInEmail.mockClear();
    await expect(signIn(ADMIN)).resolves.toEqual(FAILURE);
    expect(api.signInEmail).not.toHaveBeenCalled();
  });

  it("fails closed when the auth secret is missing", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    resetServerEnvForTests();
    await expect(signIn(ADMIN)).resolves.toEqual(FAILURE);
    expect(api.signInEmail).not.toHaveBeenCalled();
  });
});

describe("devSignIn", () => {
  const enableDev = () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ADMIN_EMAIL", "Admin@Example.com");
    vi.stubEnv("ADMIN_PASSWORD", ADMIN.password);
  };

  it("signs in the admin from .env.local in next dev with a local database", async () => {
    enableDev();
    await expect(devSignIn()).rejects.toThrow(`REDIRECT:${ADMIN_HOME_PATH}`);
    expect(api.signInEmail).toHaveBeenCalledWith({ body: { ...ADMIN, rememberMe: true }, headers: requestHeaders });
  });

  it("is refused outside next dev and against a remote database", async () => {
    enableDev();
    vi.stubEnv("NODE_ENV", "production");
    await expect(devSignIn()).resolves.toEqual(FAILURE);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "libsql://trivialidades-org.turso.io");
    await expect(devSignIn()).resolves.toEqual(FAILURE);
    expect(api.signInEmail).not.toHaveBeenCalled();
  });

  it("refuses a non-admin email and reports a wrong password", async () => {
    enableDev();
    vi.stubEnv("ADMIN_EMAIL", "player@example.com");
    await expect(devSignIn()).resolves.toEqual(FAILURE);
    expect(api.signInEmail).not.toHaveBeenCalled();
    enableDev();
    vi.stubEnv("ADMIN_PASSWORD", "wrong password");
    await expect(devSignIn()).resolves.toEqual(FAILURE);
  });
});

describe("signOut", () => {
  it("revokes every session, clears this browser's cookie, then redirects to sign-in", async () => {
    await expect(signOut()).rejects.toThrow(`REDIRECT:${ADMIN_SIGN_IN_PATH}`);
    expect(api.revokeSessions).toHaveBeenCalledWith({ headers: requestHeaders });
    expect(api.signOut).toHaveBeenCalledWith({ headers: requestHeaders });
    expect(api.revokeSessions.mock.invocationCallOrder[0]).toBeLessThan(api.signOut.mock.invocationCallOrder[0]!);
  });

  it("still clears this browser and redirects when revoking fails", async () => {
    api.revokeSessions.mockRejectedValueOnce(new Error("db down"));
    await expect(signOut()).rejects.toThrow(`REDIRECT:${ADMIN_SIGN_IN_PATH}`);
    expect(api.signOut).toHaveBeenCalledWith({ headers: requestHeaders });
  });

  it("redirects when there is no session at all", async () => {
    api.revokeSessions.mockRejectedValueOnce(new Error("UNAUTHORIZED"));
    api.signOut.mockRejectedValueOnce(new Error("UNAUTHORIZED"));
    await expect(signOut()).rejects.toThrow(`REDIRECT:${ADMIN_SIGN_IN_PATH}`);
  });
});
