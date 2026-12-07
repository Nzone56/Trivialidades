import "server-only";

import { registerAttempt } from "@/features/admin/server/throttle";

/** Per visitor: 10 new guests / 15 min (a family on one Wi-Fi fits). */
export const MAX_GUEST_SIGN_INS = 10;
/** Across all visitors: caps a flood of throwaway guests from rotating addresses. */
export const MAX_GLOBAL_GUEST_SIGN_INS = 300;
export const GUEST_GLOBAL_KEY = "guest:global";
/** Per visitor: 20 Google starts / 15 min. Each start writes an OAuth state row, so it is bounded too. */
export const MAX_GOOGLE_STARTS = 20;

/**
 * Guest sign-ins share the attempts table with admin sign-ins, under their own `guest:` keys (same window and purge).
 * A visitor over their own limit is refused before the global count, so one address can never use up the global cap.
 */
export async function registerGuestSignIn(visitorKey: string, now = Date.now()): Promise<boolean> {
  if (!(await registerAttempt(`guest:${visitorKey}`, now, MAX_GUEST_SIGN_INS))) return false;
  return registerAttempt(GUEST_GLOBAL_KEY, now, MAX_GLOBAL_GUEST_SIGN_INS);
}

/** Records one Google start for the visitor and says whether it may proceed. */
export async function registerGoogleStart(visitorKey: string, now = Date.now()): Promise<boolean> {
  return registerAttempt(`google:${visitorKey}`, now, MAX_GOOGLE_STARTS);
}
