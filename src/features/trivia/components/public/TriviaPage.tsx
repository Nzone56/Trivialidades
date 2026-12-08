import type { ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { LeaderboardList } from "@/features/leaderboard/components/LeaderboardList";
import type { LeaderboardEntry } from "@/features/leaderboard/types/leaderboard";
import { mediaUrl } from "@/features/media/lib/paths";
import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Bezel } from "@/shared/components/brand/surface/Bezel";
import { Tag } from "@/shared/components/brand/tag/Tag";

import { TRIVIA_COPY } from "../../copy";
import { triviaPlayPath } from "../../lib/paths";
import type { PublicTrivia } from "../../server/queries";

const copy = TRIVIA_COPY.public;

/** Shared frame of the page and its skeleton: top bar, then cover + details, then the board. */
export function TriviaPageFrame({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 pt-5 pb-16 sm:px-8 sm:pt-7">
      <header className="flex items-center justify-between">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-bold tracking-tight transition-colors hover:text-primary">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {copy.home}
        </Link>
      </header>
      {children}
    </main>
  );
}

interface TriviaPageProps {
  trivia: PublicTrivia;
  top: LeaderboardEntry[];
}

/** A published trivia's public page: cover, description, "Jugar" and the top 10 of its leaderboard. */
export function TriviaPage({ trivia, top }: TriviaPageProps) {
  return (
    <TriviaPageFrame>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5 lg:items-start lg:gap-12">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-muted">
            {trivia.coverPath ? (
              <Image src={mediaUrl(trivia.coverPath)} alt="" fill unoptimized priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-primary">
                <Equalizer bars={7} className="h-16" />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-4">
            <Tag>{copy.eyebrow}</Tag>
            <h1 className="font-display text-headline font-extrabold tracking-tight text-balance break-words">{trivia.title}</h1>
            {trivia.description && <p className="max-w-2xl text-lg text-pretty whitespace-pre-line text-muted-foreground">{trivia.description}</p>}
            <p className="text-sm text-muted-foreground">{copy.questions(trivia.questions.length)}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <PillButton asChild size="lg">
              <Link href={triviaPlayPath(trivia.slug)}>
                {copy.play}
                <PillIcon>
                  <ArrowUpRight className="size-4" />
                </PillIcon>
              </Link>
            </PillButton>
            <p className="text-sm text-muted-foreground">{copy.rankedNote}</p>
          </div>
        </div>

        <Bezel className="lg:col-span-2" innerClassName="flex flex-col gap-4 p-4 sm:p-6">
          <h2 className="font-display text-2xl font-bold">{copy.boardTitle}</h2>
          <LeaderboardList entries={top} label={copy.boardTitle} />
        </Bezel>
      </div>
    </TriviaPageFrame>
  );
}

/** Mirrors `TriviaPage` while the trivia loads. */
export function TriviaPageSkeleton() {
  return (
    <TriviaPageFrame>
      <div aria-hidden="true" className="grid grid-cols-1 gap-8 lg:grid-cols-5 lg:items-start lg:gap-12">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <div className="aspect-video animate-pulse rounded-xl bg-muted" />
          <div className="flex flex-col gap-4">
            <div className="h-7 w-36 animate-pulse rounded-full bg-muted" />
            <div className="h-14 w-3/4 animate-pulse rounded-md bg-muted" />
            <div className="h-6 w-full animate-pulse rounded-md bg-muted" />
          </div>
          <div className="h-14 w-36 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="rounded-xl bg-foreground/3 p-1.5 ring-1 ring-border lg:col-span-2">
          <div className="flex flex-col gap-2 rounded-lg bg-card p-4 sm:p-6">
            <div className="mb-2 h-8 w-24 animate-pulse rounded-md bg-muted" />
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="h-12 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        </div>
      </div>
    </TriviaPageFrame>
  );
}
