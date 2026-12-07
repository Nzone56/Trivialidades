"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";

import { getAdmin } from "@/features/admin/server/auth";
import { getDb } from "@/shared/lib/db/client";
import { plays } from "@/shared/lib/db/schema";

import { LEADERBOARD_COPY } from "../copy";
import { setEntryHiddenSchema, type ModerationResult } from "../types/leaderboard";

import { leaderboardTag } from "./tags";

const FAILURE: ModerationResult = { ok: false, error: LEADERBOARD_COPY.admin.error };

/**
 * Admin only: hides a ranked play from every public leaderboard (an offensive nickname), or shows it again. The play is
 * kept, so it still holds the player's ranked slot.
 */
export async function setEntryHidden(input: unknown): Promise<ModerationResult> {
  if (!(await getAdmin())) return FAILURE;
  const parsed = setEntryHiddenSchema.safeParse(input);
  if (!parsed.success) return FAILURE;

  try {
    const [updated] = await getDb()
      .update(plays)
      .set({ hidden: parsed.data.hidden })
      .where(and(eq(plays.id, parsed.data.playId), eq(plays.isRanked, true)))
      .returning({ triviaId: plays.triviaId });
    if (!updated) return FAILURE;
    updateTag(leaderboardTag(updated.triviaId));
    return { ok: true };
  } catch {
    return FAILURE;
  }
}
