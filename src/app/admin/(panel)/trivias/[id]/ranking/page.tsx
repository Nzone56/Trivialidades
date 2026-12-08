import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { RankingModeration } from "@/features/leaderboard/components/RankingModeration";
import { LEADERBOARD_COPY } from "@/features/leaderboard/copy";
import { listLeaderboardForAdmin } from "@/features/leaderboard/server/queries";
import { triviaBuilderPath } from "@/features/trivia/lib/paths";
import { getTriviaForBuilder } from "@/features/trivia/server/queries";
import { triviaIdSchema } from "@/features/trivia/types/trivia";

const copy = LEADERBOARD_COPY.admin;

export const metadata: Metadata = {
  title: copy.metaTitle,
};

/** Admin only (the panel layout and both queries check): a trivia's ranked plays, to hide offensive nicknames. */
export default async function TriviaRankingRoute({ params }: PageProps<"/admin/trivias/[id]/ranking">) {
  const { id } = await params;
  if (!triviaIdSchema.safeParse(id).success) notFound();
  const [loaded, entries] = await Promise.all([getTriviaForBuilder(id), listLeaderboardForAdmin(id)]);
  if (!loaded) notFound();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
      <Link href={triviaBuilderPath(id)} className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {copy.back}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance break-words">
          {copy.title} · {loaded.draft.title}
        </h1>
        <p className="text-pretty text-muted-foreground">{copy.lead}</p>
      </div>
      <RankingModeration entries={entries} />
    </main>
  );
}
