import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { triviaPublicPath } from "@/features/trivia/lib/paths";
import { getPublishedTrivias } from "@/features/trivia/server/queries";

/**
 * The home and every published trivia's page. Drafts, the play steps and the panel (/admin) are never listed. Built per
 * request from the cached list (the build has no database), so publishing shows up at once.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const trivias = await getPublishedTrivias();
  return [
    { url: new URL("/", siteUrl).toString(), changeFrequency: "daily", priority: 1 },
    ...trivias.map((trivia) => ({
      url: new URL(triviaPublicPath(trivia.slug), siteUrl).toString(),
      lastModified: trivia.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
