import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getLeaderboard } from "@/features/leaderboard/server/queries";
import { TriviaPage } from "@/features/trivia/components/public/TriviaPage";
import { TRIVIA_COPY } from "@/features/trivia/copy";
import { triviaPublicPath } from "@/features/trivia/lib/paths";
import { getPublishedTrivia, type PublicTrivia } from "@/features/trivia/server/queries";
import { SLUG_PATTERN } from "@/features/trivia/types/trivia";

/** A published trivia by slug, or null; a malformed slug never reaches the database or the cache. */
async function findTrivia(slug: string): Promise<PublicTrivia | null> {
  return SLUG_PATTERN.test(slug) ? getPublishedTrivia(slug) : null;
}

export async function generateMetadata({ params }: PageProps<"/trivias/[slug]">): Promise<Metadata> {
  const trivia = await findTrivia((await params).slug);
  if (!trivia) return {};
  const title = TRIVIA_COPY.public.metaTitle(trivia.title);
  const description = trivia.description || TRIVIA_COPY.public.metaDescription(trivia.title);
  // The OG image comes from the colocated `opengraph-image.tsx`.
  return {
    title,
    description,
    alternates: { canonical: triviaPublicPath(trivia.slug) },
    openGraph: { title, description, type: "website", locale: "es_CO", url: triviaPublicPath(trivia.slug) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TriviaRoute({ params }: PageProps<"/trivias/[slug]">) {
  const trivia = await findTrivia((await params).slug);
  if (!trivia) notFound();
  const top = await getLeaderboard(trivia.id);
  return <TriviaPage trivia={trivia} top={top} />;
}
