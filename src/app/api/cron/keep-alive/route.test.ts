// @vitest-environment node
import { resetServerEnvForTests } from "@/shared/lib/env";
import { TEST_ENV } from "@/test/db";

import { GET } from "./route";

const run = vi.fn();
vi.mock("@/shared/lib/db/client", () => ({ getDb: () => ({ run }) }));
const purgeExpiredAttempts = vi.fn(async () => {});
vi.mock("@/features/admin/server/throttle", () => ({ purgeExpiredAttempts: () => purgeExpiredAttempts() }));
const sweepOrphanMedia = vi.fn(async () => []);
vi.mock("@/features/trivia/server/mediaRefs", () => ({ sweepOrphanMedia: () => sweepOrphanMedia() }));

const call = (authorization?: string) => GET(new Request("http://localhost:3000/api/cron/keep-alive", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
  resetServerEnvForTests();
  run.mockResolvedValue({ rows: [] });
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvForTests();
  run.mockReset();
});

describe("GET /api/cron/keep-alive", () => {
  it("runs one query, purges expired throttle rows, sweeps orphan media and answers 200 with the cron secret", async () => {
    const response = await call(`Bearer ${TEST_ENV.CRON_SECRET}`);
    expect(response.status).toBe(200);
    expect(run).toHaveBeenCalledTimes(1);
    expect(purgeExpiredAttempts).toHaveBeenCalledTimes(1);
    expect(sweepOrphanMedia).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["no authorization header", undefined],
    ["a wrong secret", "Bearer wrong-secret-wrong-secret"],
    ["the secret without the Bearer prefix", TEST_ENV.CRON_SECRET],
  ])("answers 401 with %s and touches nothing", async (_, authorization) => {
    const response = await call(authorization);
    expect(response.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
    expect(sweepOrphanMedia).not.toHaveBeenCalled();
  });

  it("answers 401 when CRON_SECRET is not configured", async () => {
    vi.stubEnv("CRON_SECRET", undefined);
    resetServerEnvForTests();
    expect((await call("Bearer undefined")).status).toBe(401);
  });

  it("answers 401 when the env is invalid (fails closed)", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    resetServerEnvForTests();
    expect((await call(`Bearer ${TEST_ENV.CRON_SECRET}`)).status).toBe(401);
  });

  it("answers 503 when the database is unreachable", async () => {
    run.mockRejectedValueOnce(new Error("offline"));
    expect((await call(`Bearer ${TEST_ENV.CRON_SECRET}`)).status).toBe(503);
  });
});
