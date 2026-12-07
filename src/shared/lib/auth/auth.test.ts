// @vitest-environment node
import { createTestDb, TEST_ENV, type TestDb } from "@/test/db";

let db: TestDb;
let cleanup: () => void;

vi.mock("../db/client", () => ({ getDb: () => db }));

// A fresh module per test, so the cached instance picks up that test's NODE_ENV.
async function loadAuth() {
  vi.resetModules();
  return (await import("./auth")).getAuth();
}

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("getAuth", () => {
  it("returns one shared instance", async () => {
    vi.resetModules();
    const { getAuth } = await import("./auth");
    expect(getAuth()).toBe(getAuth());
  });

  it("sets HttpOnly, SameSite=Strict session cookies", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const { sessionToken } = (await (await loadAuth()).$context).authCookies;
    expect(sessionToken.attributes).toMatchObject({ httpOnly: true, sameSite: "strict", secure: false });
  });

  it("adds Secure and the __Secure- prefix in production, even behind an http base URL", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { sessionToken } = (await (await loadAuth()).$context).authCookies;
    expect(sessionToken.attributes).toMatchObject({ httpOnly: true, sameSite: "strict", secure: true });
    expect(sessionToken.name).toMatch(/^__Secure-/);
  });

  it("keeps password sign-up closed and the session cookie cache off", async () => {
    const { options } = await loadAuth();
    expect(options.emailAndPassword).toMatchObject({ enabled: true, disableSignUp: true });
    expect(options.session?.cookieCache?.enabled).toBe(false);
    expect(options.disabledPaths).toEqual(expect.arrayContaining(["/sign-in/email", "/sign-up/email"]));
  });

  it("does not store client IPs on sessions", async () => {
    const { options } = await loadAuth();
    expect(options.advanced?.ipAddress?.disableIpTracking).toBe(true);
  });

  it("does not let users set their own role", async () => {
    const { options } = await loadAuth();
    expect(options.user?.additionalFields?.role).toMatchObject({ input: false, defaultValue: "player" });
  });
});
