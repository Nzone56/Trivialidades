"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { visitorKey } from "@/features/admin/server/throttle";
import { getAuth, isGoogleConfigured } from "@/shared/lib/auth/auth";
import { getDb } from "@/shared/lib/db/client";
import { user } from "@/shared/lib/db/schema";
import { getServerEnv } from "@/shared/lib/env";

import { PLAYERS_COPY } from "../copy";
import { PLAYER_CONTINUE_PATH, PLAYER_SIGN_IN_PATH, safeReturnPath, withReturnPath } from "../lib/paths";
import { nicknameFormSchema } from "../types/nickname";
import type { IdentityResult } from "../types/player";

import { getPlayer } from "./identity";
import { registerGoogleStart, registerGuestSignIn } from "./throttle";

const FAILURE: IdentityResult = { ok: false, error: PLAYERS_COPY.identity.genericError };

/** Validation errors are safe to show (they describe the player's own input); anything else gets the generic error. */
function parseNickname(input: unknown): { ok: true; nickname: string } | { ok: false; error: string } {
  const parsed = nicknameFormSchema.safeParse(input);
  if (parsed.success) return { ok: true, nickname: parsed.data.nickname };
  return { ok: false, error: parsed.error.issues[0]?.message ?? PLAYERS_COPY.identity.genericError };
}

async function rename(userId: string, nickname: string): Promise<void> {
  // Display only: `name` never decides access (CLAUDE.md §3). Only this user's own row is written.
  await getDb().update(user).set({ name: nickname, updatedAt: new Date() }).where(eq(user.id, userId));
}

/**
 * Plays as a guest with a nickname. Public endpoint: validates the nickname, throttles new guests per visitor and globally,
 * creates a Better Auth anonymous user (session cookie set by `nextCookies`) and names it. A visitor who already has a
 * session only gets the new name.
 */
export async function signInAsGuest(input: unknown): Promise<IdentityResult> {
  const parsed = parseNickname(input);
  if (!parsed.ok) return parsed;

  try {
    const current = await getPlayer();
    if (current) {
      await rename(current.id, parsed.nickname);
      return { ok: true, name: parsed.nickname };
    }

    const requestHeaders = await headers();
    if (!(await registerGuestSignIn(visitorKey(requestHeaders)))) return FAILURE;
    const { user: guest } = await getAuth().api.signInAnonymous({ headers: requestHeaders });
    await rename(guest.id, parsed.nickname);
    return { ok: true, name: parsed.nickname };
  } catch {
    return FAILURE;
  }
}

/** Changes the signed-in player's display name (guest nickname or the Google name), with the same rules as a new nickname. */
export async function setNickname(input: unknown): Promise<IdentityResult> {
  const parsed = parseNickname(input);
  if (!parsed.ok) return parsed;

  try {
    const current = await getPlayer();
    if (!current) return FAILURE;
    await rename(current.id, parsed.nickname);
    return { ok: true, name: parsed.nickname };
  } catch {
    return FAILURE;
  }
}

/**
 * Starts Google: a guest links it to their own user (`linkSocial`, same user id, so their plays stay theirs); anyone else
 * signs in. Redirects to Google; Google returns to `/api/auth/callback/google`, then to `/ingresar/continuar`.
 * Errors also go through `/ingresar/continuar` (with `error=…`), which forwards them to `/ingresar`, so the error page
 * still sees the player's Strict session cookie.
 */
export async function continueWithGoogle(returnTo: unknown): Promise<IdentityResult> {
  const path = safeReturnPath(returnTo);
  let url: string | undefined;

  try {
    if (!isGoogleConfigured(getServerEnv())) return { ok: false, error: PLAYERS_COPY.identity.googleError };
    const requestHeaders = await headers();
    if (!(await registerGoogleStart(visitorKey(requestHeaders)))) return { ok: false, error: PLAYERS_COPY.identity.googleError };
    const body = {
      provider: "google" as const,
      callbackURL: withReturnPath(PLAYER_CONTINUE_PATH, path),
      errorCallbackURL: withReturnPath(PLAYER_CONTINUE_PATH, path),
      disableRedirect: true,
    };
    const player = await getPlayer();
    const result = player?.isGuest
      ? await getAuth().api.linkSocialAccount({ body, headers: requestHeaders })
      : await getAuth().api.signInSocial({ body, headers: requestHeaders });
    url = result.url;
  } catch {
    return { ok: false, error: PLAYERS_COPY.identity.googleError };
  }

  if (!url?.startsWith("https://accounts.google.com/")) return { ok: false, error: PLAYERS_COPY.identity.googleError };
  redirect(url);
}

/** "No soy yo": revokes every session of this player and clears the cookie, then reloads the identity step. */
export async function signOutPlayer(returnTo: unknown): Promise<void> {
  const requestHeaders = await headers();
  try {
    await getAuth().api.revokeSessions({ headers: requestHeaders });
  } catch {
    // No session or the database is down: still clear this browser below.
  }
  try {
    await getAuth().api.signOut({ headers: requestHeaders });
  } catch {
    // Already signed out.
  }

  redirect(withReturnPath(PLAYER_SIGN_IN_PATH, safeReturnPath(returnTo)));
}
