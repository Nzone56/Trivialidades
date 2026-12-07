import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/shared/lib/db/client";
import { correctOptions } from "@/shared/lib/db/schema";

/**
 * The scoring module's only read of the answer key (`correct_options`). Called by the play actions after a question is
 * answered (or when the play is over), never to build what a player sees before answering.
 */
export async function readCorrectOptions(questionIds: readonly string[]): Promise<Map<string, string>> {
  if (questionIds.length === 0) return new Map();
  const rows = await getDb()
    .select({ questionId: correctOptions.questionId, optionId: correctOptions.optionId })
    .from(correctOptions)
    .where(inArray(correctOptions.questionId, [...questionIds]));
  return new Map(rows.map((row) => [row.questionId, row.optionId]));
}
