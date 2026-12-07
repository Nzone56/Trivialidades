import "server-only";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import { getServerEnv } from "../env";

import * as schema from "./schema";

function createDb() {
  const env = getServerEnv();
  const client = createClient({ url: env.DATABASE_URL, authToken: env.DATABASE_AUTH_TOKEN });
  return drizzle(client, { schema });
}

export type Db = ReturnType<typeof createDb>;

let cached: Db | undefined;

/** The one database client. Created on first use, so importing this module never needs the env. */
export function getDb(): Db {
  cached ??= createDb();
  return cached;
}
