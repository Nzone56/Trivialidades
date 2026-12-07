import "server-only";

import { createHmac } from "node:crypto";

import { and, count, eq, gt, lte } from "drizzle-orm";

import { getDb } from "@/shared/lib/db/client";
import { adminLoginAttempts } from "@/shared/lib/db/schema";
import { getServerEnv } from "@/shared/lib/env";

/** Per visitor: 5 attempts / 15 min. */
export const MAX_ATTEMPTS = 5;
/** Across all visitors: caps brute force from rotating addresses. A flood can lock the panel for 15 min, never open it. */
export const MAX_GLOBAL_ATTEMPTS = 20;
export const GLOBAL_KEY = "global";
export const WINDOW_MS = 15 * 60 * 1000;

/** The visitor's IP as Vercel reports it. Vercel overwrites both headers, so a client can't spoof them in production. */
export function readClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return headers.get("x-real-ip")?.trim() || forwarded || "unknown";
}

/** IPv6 visitors usually own a whole /64, so they are counted by its prefix (first four groups); IPv4 stays as is. */
export function throttleSubject(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail = ""] = ip.toLowerCase().split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...headGroups, ...Array(Math.max(0, 8 - headGroups.length - tailGroups.length)).fill("0"), ...tailGroups] : headGroups;
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}

/** HMAC-SHA256 of the IP (or IPv6 /64), keyed by the auth secret: the table never stores an IP, and the hash can't be brute-forced offline. */
export function visitorKey(headers: Headers): string {
  return createHmac("sha256", getServerEnv().BETTER_AUTH_SECRET)
    .update(throttleSubject(readClientIp(headers)))
    .digest("hex");
}

/**
 * Records one attempt and says whether it may proceed. The attempt is written before the password is checked,
 * so parallel requests can't slip past the limit.
 */
export async function registerAttempt(key: string, now = Date.now(), max = MAX_ATTEMPTS): Promise<boolean> {
  const db = getDb();
  const windowStart = now - WINDOW_MS;
  await db.delete(adminLoginAttempts).where(and(eq(adminLoginAttempts.visitorKey, key), lte(adminLoginAttempts.attemptedAt, windowStart)));
  await db.insert(adminLoginAttempts).values({ visitorKey: key, attemptedAt: now });
  const [row] = await db
    .select({ total: count() })
    .from(adminLoginAttempts)
    .where(and(eq(adminLoginAttempts.visitorKey, key), gt(adminLoginAttempts.attemptedAt, windowStart)));
  return (row?.total ?? 0) <= max;
}

/** Records the attempt for the visitor and for the global cap; both must allow it. */
export async function registerSignInAttempt(key: string, now = Date.now()): Promise<boolean> {
  const visitorAllowed = await registerAttempt(key, now, MAX_ATTEMPTS);
  const globalAllowed = await registerAttempt(GLOBAL_KEY, now, MAX_GLOBAL_ATTEMPTS);
  return visitorAllowed && globalAllowed;
}

/** Deletes every attempt older than the window, including visitors who never came back (run by the daily cron). */
export async function purgeExpiredAttempts(now = Date.now()): Promise<void> {
  await getDb()
    .delete(adminLoginAttempts)
    .where(lte(adminLoginAttempts.attemptedAt, now - WINDOW_MS));
}

/** A successful sign-in clears the visitor's attempts. */
export async function clearAttempts(key: string): Promise<void> {
  await getDb().delete(adminLoginAttempts).where(eq(adminLoginAttempts.visitorKey, key));
}
