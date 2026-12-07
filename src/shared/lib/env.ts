import "server-only";

import { z } from "zod";

// An empty variable (`DATABASE_AUTH_TOKEN=` as in .env.template) counts as unset.
const optionalSecret = (min: number) => z.preprocess((value) => (value === "" ? undefined : value), z.string().min(min).optional());

/** Server-only configuration. Read lazily, so `next build` and tests never need real secrets unless the code runs. */
export const serverEnvSchema = z
  .object({
    // `file:local.db` locally; `libsql://<db>-<org>.turso.io` in production.
    DATABASE_URL: z.string().min(1),
    // Required for remote Turso databases, unused for `file:` URLs.
    DATABASE_AUTH_TOKEN: optionalSecret(1),
    // Signs session cookies and keys the visitor hash. At least 32 characters.
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    // Protects the keep-alive cron. Optional so local dev works; the route refuses every call without it.
    CRON_SECRET: optionalSecret(16),
    // Bytes of media the database may hold. Uploads are refused past 80% of it. Default: Turso Free's 5 GB.
    // Google sign-in for players (#7). Both or neither: without them the Google button is hidden and guests still play.
    GOOGLE_CLIENT_ID: optionalSecret(1),
    GOOGLE_CLIENT_SECRET: optionalSecret(1),
    MEDIA_STORAGE_BUDGET_BYTES: z.preprocess((value) => (value === "" ? undefined : value), z.coerce.number().int().positive().default(5_000_000_000)),
  })
  .refine((env) => Boolean(env.GOOGLE_CLIENT_ID) === Boolean(env.GOOGLE_CLIENT_SECRET), {
    message: "Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither",
    path: ["GOOGLE_CLIENT_SECRET"],
  })
  .refine((env) => env.DATABASE_URL.startsWith("file:") || Boolean(env.DATABASE_AUTH_TOKEN), {
    message: "DATABASE_AUTH_TOKEN is required for a remote database",
    path: ["DATABASE_AUTH_TOKEN"],
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/** Parses `process.env` once. Throws (fails closed) when a required variable is missing or malformed. */
export function getServerEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse(process.env);
  return cached;
}

/** Test helper: forget the parsed env so a test can stub different variables. */
export function resetServerEnvForTests() {
  cached = undefined;
}
