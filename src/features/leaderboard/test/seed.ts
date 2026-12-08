import { randomUUID } from "node:crypto";

import { plays } from "@/shared/lib/db/schema";
import type { TestDb } from "@/test/db";

interface SeedPlay {
  triviaId: string;
  userId: string;
  displayName?: string;
  score: number;
  totalMs?: number;
  finishedAt?: number | null;
  isRanked?: boolean;
  abandoned?: boolean;
  hidden?: boolean;
}

/** Writes a play straight to the test database (finished and ranked unless told otherwise). */
export async function seedPlay(db: TestDb, play: SeedPlay): Promise<string> {
  const id = randomUUID();
  await db.insert(plays).values({
    id,
    triviaId: play.triviaId,
    userId: play.userId,
    displayName: play.displayName ?? play.userId,
    layout: [],
    startedAt: 0,
    finishedAt: play.finishedAt === undefined ? 1 : play.finishedAt,
    score: play.score,
    correctCount: 1,
    totalMs: play.totalMs ?? 1000,
    isRanked: play.isRanked ?? true,
    abandoned: play.abandoned ?? false,
    hidden: play.hidden ?? false,
  });
  return id;
}
