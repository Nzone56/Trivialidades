import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";

import { LivePlay } from "@/features/play/components/LivePlay";
import { PlaySkeleton } from "@/features/play/components/PlaySkeleton";
import { PLAY_COPY } from "@/features/play/copy";
import { getPlayer } from "@/features/players/server/identity";
import { triviaPlayPath } from "@/features/trivia/lib/paths";
import { getPublishedTrivia, type PublicTrivia } from "@/features/trivia/server/queries";
import { SLUG_PATTERN } from "@/features/trivia/types/trivia";
import { isGoogleConfigured } from "@/shared/lib/auth/auth";
import { getServerEnv } from "@/shared/lib/env";

/** A published trivia by slug, or null; a malformed slug never reaches the database or the cache. */
async function findTrivia(slug: string): Promise<PublicTrivia | null> {
  return SLUG_PATTERN.test(slug) ? getPublishedTrivia(slug) : null;
}

export async function generateMetadata({ params }: PageProps<"/trivias/[slug]/jugar">): Promise<Metadata> {
  const trivia = await findTrivia((await params).slug);
  if (!trivia) return {};
  return {
    title: PLAY_COPY.metaTitle(trivia.title),
    description: PLAY_COPY.metaDescription(trivia.title),
    // The trivia's own page is the one to share and index; this is a step of the play.
    robots: { index: false, follow: true },
  };
}

function googleEnabled(): boolean {
  try {
    return isGoogleConfigured(getServerEnv());
  } catch {
    return false;
  }
}

/** Dynamic part: who is playing (reads the session cookie). */
async function PlayForPlayer({ trivia }: { trivia: PublicTrivia }) {
  // The session check reads the clock: keep it out of the prerendered shell (runtime prefetches included).
  await io();
  const player = await getPlayer();
  return <LivePlay trivia={trivia} player={player} googleEnabled={googleEnabled()} returnPath={triviaPlayPath(trivia.slug)} />;
}

export default async function PlayRoute({ params }: PageProps<"/trivias/[slug]/jugar">) {
  const trivia = await findTrivia((await params).slug);
  if (!trivia) notFound();
  return (
    <Suspense fallback={<PlaySkeleton />}>
      <PlayForPlayer trivia={trivia} />
    </Suspense>
  );
}
