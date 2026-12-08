import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

import * as schema from "@/shared/lib/db/schema";

/**
 * A throwaway SQLite file with every migration in drizzle/ applied: tests run the real SQL, not a mock.
 * A file, not `:memory:`, because libSQL opens a new connection per transaction and a memory DB would be empty there.
 */
export async function createTestDb() {
  const file = path.join(tmpdir(), `trivialidades-test-${randomUUID()}.db`);
  const client = createClient({ url: `file:${file}` });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, "../../drizzle") });

  const cleanup = () => {
    client.close();
    try {
      rmSync(file, { force: true });
    } catch {
      // Windows may hold the file a moment after close; it is in the OS temp folder, so leaving it is harmless.
    }
  };
  return { db, cleanup };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>["db"];

export const TEST_ENV = {
  DATABASE_URL: "file:unused.db",
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0123",
  BETTER_AUTH_URL: "http://localhost:3000",
  CRON_SECRET: "cron-secret-for-tests",
} as const;
