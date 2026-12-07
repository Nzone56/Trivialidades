import { timingSafeEqual } from "node:crypto";

import { sql } from "drizzle-orm";

import { purgeExpiredAttempts } from "@/features/admin/server/throttle";
import { sweepOrphanMedia } from "@/features/trivia/server/mediaRefs";
import { getDb } from "@/shared/lib/db/client";
import { getServerEnv } from "@/shared/lib/env";

function isAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/** Daily Vercel cron (vercel.json): one cheap query so an idle free Turso database is never archived. */
export async function GET(request: Request) {
  let secret: string | undefined;
  try {
    secret = getServerEnv().CRON_SECRET;
  } catch {
    // Env missing or malformed: refuse (fail closed).
  }

  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return new Response(null, { status: 401 });
  }

  try {
    await getDb().run(sql`select 1`);
    // Housekeeping on the same daily call: drop throttle rows of visitors who never came back.
    await purgeExpiredAttempts();
    // ...and files uploaded over a day ago that no trivia uses (replaced or never saved in the builder).
    await sweepOrphanMedia();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
