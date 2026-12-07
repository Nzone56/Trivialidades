import { connection } from "next/server";

import { getPublishedTrivias } from "@/features/trivia/server/queries";

import { HOME_COPY } from "../copy";

import { TriviaCard } from "./TriviaCard";

const GRID = "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3";

/** The published trivias, newest first, or an empty state. */
export async function TriviaGrid() {
  // Read at request time (from the cached list): the build has no database to prerender it from.
  await connection();
  const trivias = await getPublishedTrivias();
  if (trivias.length === 0) return <p className="max-w-md text-lg text-pretty text-muted-foreground">{HOME_COPY.gridEmpty}</p>;
  return (
    <ul className={GRID}>
      {trivias.map((trivia) => (
        <li key={trivia.id}>
          <TriviaCard trivia={trivia} />
        </li>
      ))}
    </ul>
  );
}

/** Mirrors `TriviaGrid`: same grid and card shape. */
export function TriviaGridSkeleton() {
  return (
    <ul aria-hidden="true" className={GRID}>
      {[0, 1, 2].map((index) => (
        <li key={index} className="rounded-xl bg-foreground/3 p-1.5 ring-1 ring-border">
          <div className="flex flex-col gap-4 rounded-lg bg-card p-2">
            <div className="aspect-video animate-pulse rounded-md bg-muted" />
            <div className="flex flex-col gap-3 px-3 pb-3">
              <div className="h-8 w-2/3 animate-pulse rounded-md bg-muted" />
              <div className="h-5 w-full animate-pulse rounded-md bg-muted" />
              <div className="h-5 w-24 animate-pulse rounded-md bg-muted" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
