import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Admin sign-in attempts, for the per-visitor throttle. `visitor_key` is an HMAC-SHA256 of the IP, never the IP.
 * Private: only `features/admin/server/throttle.ts` reads or writes it.
 */
export const adminLoginAttempts = sqliteTable(
  "admin_login_attempts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    visitorKey: text("visitor_key").notNull(),
    attemptedAt: integer("attempted_at").notNull(),
  },
  (table) => [index("admin_login_attempts_visitor_idx").on(table.visitorKey, table.attemptedAt)]
);
