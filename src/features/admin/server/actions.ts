"use server";

import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/shared/lib/auth/auth";
import { getDb } from "@/shared/lib/db/client";
import { user } from "@/shared/lib/db/schema";

import { ADMIN_COPY } from "../copy";
import { isDevSignInEnabled } from "../lib/devSignIn";
import { ADMIN_HOME_PATH, ADMIN_SIGN_IN_PATH } from "../lib/paths";
import { signInSchema, type SignInResult } from "../types/signIn";

import { clearAttempts, registerSignInAttempt, visitorKey } from "./throttle";

const FAILURE: SignInResult = { ok: false, error: ADMIN_COPY.signIn.genericError };

async function isAdminEmail(email: string): Promise<boolean> {
  const [row] = await getDb().select({ role: user.role }).from(user).where(eq(user.email, email));
  return row?.role === "admin";
}

/**
 * Admin sign-in. Public endpoint: validates, throttles per visitor (5 attempts / 15 min) and globally (20 / 15 min), accepts only admin accounts,
 * and returns one generic error for every failure. Fails closed when the env or database is unavailable.
 */
export async function signIn(input: unknown): Promise<SignInResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return FAILURE;
  const email = parsed.data.email.toLowerCase();

  try {
    const requestHeaders = await headers();
    const key = visitorKey(requestHeaders);
    if (!(await registerSignInAttempt(key))) return FAILURE;
    if (!(await isAdminEmail(email))) {
      // Spend the same password-hash time as a real check, so timing doesn't reveal which email is the admin's.
      await hashPassword(parsed.data.password);
      return FAILURE;
    }

    await getAuth().api.signInEmail({ body: { email, password: parsed.data.password, rememberMe: true }, headers: requestHeaders });
    await clearAttempts(key);
  } catch {
    return FAILURE;
  }

  redirect(ADMIN_HOME_PATH);
}

/**
 * Local development only: signs in the seeded admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env.local`, through
 * Better Auth like `signIn`. Refused unless `isDevSignInEnabled` (`next dev` with a `file:` database).
 */
export async function devSignIn(): Promise<SignInResult> {
  if (!isDevSignInEnabled(process.env)) return FAILURE;
  const email = (process.env.ADMIN_EMAIL ?? "").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";

  try {
    if (!(await isAdminEmail(email))) return FAILURE;
    await getAuth().api.signInEmail({ body: { email, password, rememberMe: true }, headers: await headers() });
  } catch {
    return FAILURE;
  }

  redirect(ADMIN_HOME_PATH);
}

/** Signs out everywhere: revokes every session of the user, then clears this browser's cookie. */
export async function signOut(): Promise<void> {
  const requestHeaders = await headers();
  try {
    await getAuth().api.revokeSessions({ headers: requestHeaders });
  } catch {
    // No session (already signed out) or the database is down: still clear this browser below.
  }
  try {
    await getAuth().api.signOut({ headers: requestHeaders });
  } catch {
    // Already signed out.
  }

  redirect(ADMIN_SIGN_IN_PATH);
}
