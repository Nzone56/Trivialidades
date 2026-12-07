import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "../db/client";
import { account, session, user, verification } from "../db/schema";
import { getServerEnv } from "../env";

function createAuth() {
  const env = getServerEnv();
  return betterAuth({
    appName: "Trivialidades",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "sqlite", schema: { user, session, account, verification } }),
    emailAndPassword: {
      enabled: true,
      // The admin is created by `npm run db:seed-admin`; nobody signs up with a password.
      disableSignUp: true,
      minPasswordLength: 12,
    },
    user: {
      additionalFields: {
        // `input: false`: no sign-up or profile update can set it (CLAUDE.md §3).
        role: { type: "string", required: false, defaultValue: "player", input: false },
      },
    },
    session: {
      // Off on purpose: every getSession hits the session table, so a revoked session fails at once.
      cookieCache: { enabled: false },
    },
    advanced: {
      // Explicit: Better Auth only infers `Secure` from an https base URL. In production this also adds the `__Secure-` prefix.
      useSecureCookies: process.env.NODE_ENV === "production",
      defaultCookieAttributes: { httpOnly: true, sameSite: "strict" },
      // Sessions don't store the raw client IP (CLAUDE.md §3: no IPs at rest). Better Auth's HTTP rate limiter is unused.
      ipAddress: { disableIpTracking: true },
    },
    // Email sign-in runs only through the throttled Server Action; its HTTP endpoints stay closed if the handler is ever mounted (#7).
    disabledPaths: ["/sign-in/email", "/sign-up/email"],
    // Lets Server Actions set the session cookie. Keep it last.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let cached: Auth | undefined;

/** The Better Auth instance, created on first use. */
export function getAuth(): Auth {
  cached ??= createAuth();
  return cached;
}
