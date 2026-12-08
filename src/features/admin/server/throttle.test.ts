// @vitest-environment node
import { adminLoginAttempts } from "@/shared/lib/db/schema";
import { resetServerEnvForTests } from "@/shared/lib/env";
import { createTestDb, TEST_ENV, type TestDb } from "@/test/db";

import {
  clearAttempts,
  GLOBAL_KEY,
  MAX_ATTEMPTS,
  MAX_GLOBAL_ATTEMPTS,
  purgeExpiredAttempts,
  readClientIp,
  registerAttempt,
  registerSignInAttempt,
  throttleSubject,
  visitorKey,
  WINDOW_MS,
} from "./throttle";

let db: TestDb;
let cleanup: () => void;

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
  resetServerEnvForTests();
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  resetServerEnvForTests();
});

describe("readClientIp", () => {
  it.each([
    ["x-real-ip first", { "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" }, "1.1.1.1"],
    ["the first x-forwarded-for hop", { "x-forwarded-for": " 2.2.2.2 , 3.3.3.3" }, "2.2.2.2"],
    ["unknown without headers", {}, "unknown"],
  ])("uses %s", (_, init, expected) => {
    expect(readClientIp(new Headers(init))).toBe(expected);
  });
});

describe("throttleSubject", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:aa:bb:1:2:3:4", "2001:db8:aa:bb::/64"],
    ["2001:DB8:0aa:0bb::9", "2001:db8:aa:bb::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["unknown", "unknown"],
  ])("%s → %s", (ip, expected) => {
    expect(throttleSubject(ip)).toBe(expected);
  });
});

describe("visitorKey", () => {
  it("counts every address of one IPv6 /64 as the same visitor", () => {
    const a = visitorKey(new Headers({ "x-real-ip": "2001:db8:aa:bb::1" }));
    expect(visitorKey(new Headers({ "x-real-ip": "2001:db8:aa:bb:ffff::2" }))).toBe(a);
    expect(visitorKey(new Headers({ "x-real-ip": "2001:db8:aa:bc::1" }))).not.toBe(a);
  });

  it("is a stable hash that never contains the IP", () => {
    const key = visitorKey(new Headers({ "x-real-ip": "203.0.113.7" }));
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.7");
    expect(visitorKey(new Headers({ "x-real-ip": "203.0.113.7" }))).toBe(key);
    expect(visitorKey(new Headers({ "x-real-ip": "203.0.113.8" }))).not.toBe(key);
  });
});

describe("registerAttempt", () => {
  const now = 1_800_000_000_000;

  it(`allows ${MAX_ATTEMPTS} attempts and refuses the next one in the window`, async () => {
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      expect(await registerAttempt("visitor", now + i)).toBe(true);
    }
    expect(await registerAttempt("visitor", now + MAX_ATTEMPTS)).toBe(false);
  });

  it("counts each visitor separately", async () => {
    for (let i = 0; i < MAX_ATTEMPTS + 1; i++) await registerAttempt("visitor-a", now);
    expect(await registerAttempt("visitor-b", now)).toBe(true);
  });

  it("forgets attempts older than the window and prunes them", async () => {
    for (let i = 0; i < MAX_ATTEMPTS + 1; i++) await registerAttempt("visitor", now);
    expect(await registerAttempt("visitor", now + WINDOW_MS + 1)).toBe(true);
    expect(await db.select().from(adminLoginAttempts)).toHaveLength(1);
  });
});

describe("registerSignInAttempt", () => {
  it(`caps all visitors together at ${MAX_GLOBAL_ATTEMPTS} attempts per window`, async () => {
    for (let i = 0; i < MAX_GLOBAL_ATTEMPTS; i++) {
      expect(await registerSignInAttempt(`rotating-visitor-${i}`, 1)).toBe(true);
    }
    expect(await registerSignInAttempt("one-more-new-visitor", 1)).toBe(false);
  });

  it("still applies the per-visitor limit", async () => {
    for (let i = 0; i < MAX_ATTEMPTS; i++) await registerSignInAttempt("visitor", 1);
    expect(await registerSignInAttempt("visitor", 1)).toBe(false);
    expect(await registerSignInAttempt("someone-else", 1)).toBe(true);
  });
});

describe("purgeExpiredAttempts", () => {
  it("drops every row older than the window, for any visitor", async () => {
    await registerAttempt("gone-visitor", 1);
    await registerAttempt(GLOBAL_KEY, 1);
    await registerAttempt("recent-visitor", WINDOW_MS + 10);
    await purgeExpiredAttempts(WINDOW_MS + 10);
    expect((await db.select().from(adminLoginAttempts)).map((row) => row.visitorKey)).toEqual(["recent-visitor"]);
  });
});

describe("clearAttempts", () => {
  it("resets only that visitor", async () => {
    for (let i = 0; i < MAX_ATTEMPTS + 1; i++) {
      await registerAttempt("visitor", 1);
      await registerAttempt("other", 1);
    }
    await clearAttempts("visitor");
    expect(await registerAttempt("visitor", 2)).toBe(true);
    expect(await registerAttempt("other", 2)).toBe(false);
  });
});
