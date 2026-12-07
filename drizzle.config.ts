import { defineConfig } from "drizzle-kit";

// `npm run db:generate` writes SQL migrations to drizzle/; `npm run db:migrate` applies them to DATABASE_URL.
// Scripts load .env.local through `node --env-file-if-exists`.
export default defineConfig({
  dialect: "turso",
  schema: "./src/shared/lib/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "file:local.db",
    // An empty value (as in .env.template) means "no token".
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  },
});
