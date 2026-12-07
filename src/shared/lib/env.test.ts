// @vitest-environment node
import { TEST_ENV } from "@/test/db";

import { getServerEnv, resetServerEnvForTests, serverEnvSchema } from "./env";

describe("serverEnvSchema", () => {
  it("accepts a local file database without a token", () => {
    expect(serverEnvSchema.safeParse(TEST_ENV).success).toBe(true);
  });

  it("requires a token for a remote database", () => {
    const result = serverEnvSchema.safeParse({ ...TEST_ENV, DATABASE_URL: "libsql://db-org.turso.io" });
    expect(result.success).toBe(false);
    expect(serverEnvSchema.safeParse({ ...TEST_ENV, DATABASE_URL: "libsql://db-org.turso.io", DATABASE_AUTH_TOKEN: "token" }).success).toBe(true);
  });

  it("treats empty optional variables as unset, as .env.template leaves them", () => {
    const result = serverEnvSchema.parse({ ...TEST_ENV, DATABASE_AUTH_TOKEN: "", CRON_SECRET: "" });
    expect(result.DATABASE_AUTH_TOKEN).toBeUndefined();
    expect(result.CRON_SECRET).toBeUndefined();
  });

  it.each([
    ["a missing auth secret", { BETTER_AUTH_SECRET: undefined }],
    ["a short auth secret", { BETTER_AUTH_SECRET: "too-short" }],
    ["a malformed auth URL", { BETTER_AUTH_URL: "not a url" }],
    ["a short cron secret", { CRON_SECRET: "short" }],
  ])("rejects %s", (_, override) => {
    expect(serverEnvSchema.safeParse({ ...TEST_ENV, ...override }).success).toBe(false);
  });
});

describe("getServerEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetServerEnvForTests();
  });

  it("parses process.env once and caches it", () => {
    for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
    const first = getServerEnv();
    vi.stubEnv("CRON_SECRET", "another-cron-secret-value");
    expect(getServerEnv()).toBe(first);
    expect(first.CRON_SECRET).toBe(TEST_ENV.CRON_SECRET);
  });

  it("throws (fails closed) when a required variable is missing", () => {
    for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    expect(() => getServerEnv()).toThrow();
  });
});
