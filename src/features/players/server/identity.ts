import "server-only";

import { headers } from "next/headers";

import { getAuth } from "@/shared/lib/auth/auth";

import type { Player } from "../types/player";

/**
 * The signed-in player (Google, guest, or the admin playing), or null. Checks the session against the database every time
 * (cookie cache is off). Dynamic: call it only inside a Suspense boundary, never from a cached function.
 */
export async function getPlayer(): Promise<Player | null> {
  try {
    const result = await getAuth().api.getSession({ headers: await headers() });
    if (!result) return null;
    return { id: result.user.id, name: result.user.name, isGuest: Boolean(result.user.isAnonymous) };
  } catch {
    // Missing env, unreachable database or a malformed cookie: treat as signed out.
    return null;
  }
}
