import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";

import { getDb } from "../db/client";
import { account, session, user, verification } from "../db/schema";
import { getServerEnv, type ServerEnv } from "../env";

import { allowAccountCreate, promoteLinkedGuest } from "./hooks";

/** Better Auth mounts its handler here; only `/callback/google` is served (`src/app/api/auth/callback/google/route.ts`). */
export const AUTH_BASE_PATH = "/api/auth";

/** Google is offered only when both credentials are set (CLAUDE.md §3, #7). */
export function isGoogleConfigured(env: ServerEnv): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function createAuth() {
  const env = getServerEnv();
  return betterAuth({
    appName: "Trivialidades",
    baseURL: env.BETTER_AUTH_URL,
    basePath: AUTH_BASE_PATH,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "sqlite", schema: { user, session, account, verification } }),
    emailAndPassword: {
      enabled: true,
      // The admin is created by `npm run db:seed-admin`; nobody signs up with a password.
      disableSignUp: true,
      minPasswordLength: 12,
    },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, prompt: "select_account" } }
        : {},
    account: {
      // Guests keep their user id by linking Google explicitly (`linkSocial`), which needs a different email than the
      // guest's placeholder. Sign-in never links by email on its own, so nobody reaches an existing user (the admin) through Google.
      accountLinking: { enabled: true, disableImplicitLinking: true, allowDifferentEmails: true, trustedProviders: ["google"] },
      encryptOAuthTokens: true,
    },
    databaseHooks: {
      account: {
        create: {
          before: async (account) => ((await allowAccountCreate(account)) ? undefined : false),
          after: async (account) => promoteLinkedGuest(account),
        },
      },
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
      // The OAuth state cookie must come back on Google's cross-site redirect to the callback, which Strict forbids.
      // It is short-lived (5 min), signed and single-use; the session cookie stays Strict (see `/ingresar/continuar`).
      cookies: { state: { attributes: { sameSite: "lax" } } },
      // Sessions don't store the raw client IP (CLAUDE.md §3: no IPs at rest). Better Auth's HTTP rate limiter is unused.
      ipAddress: { disableIpTracking: true },
    },
    // Sign-ins run only through throttled Server Actions. The HTTP handler serves only the Google callback, and these stay
    // closed even if more of it is ever mounted.
    disabledPaths: ["/sign-in/email", "/sign-up/email", "/sign-in/anonymous", "/update-user", "/delete-anonymous-user"],
    // Guests: Better Auth anonymous users (CLAUDE.md §4). The nickname is set by `features/players` after sign-in.
    // nextCookies lets Server Actions set the session cookie. Keep it last.
    plugins: [anonymous({ generateName: () => "Invitado" }), nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let cached: Auth | undefined;

/** The Better Auth instance, created on first use. */
export function getAuth(): Auth {
  cached ??= createAuth();
  return cached;
}
