import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { mediaUrl } from "@/features/media/lib/paths";
import { triviaPublicPath } from "@/features/trivia/lib/paths";
import type { PublishedTriviaCard } from "@/features/trivia/server/queries";
import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Bezel } from "@/shared/components/brand/surface/Bezel";

import { HOME_COPY } from "../copy";

/** One published trivia on the home grid: cover, title, description and question count, linking to its page. */
export function TriviaCard({ trivia }: { trivia: PublishedTriviaCard }) {
  return (
    <Link
      href={triviaPublicPath(trivia.slug)}
      aria-label={HOME_COPY.play(trivia.title)}
      className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Bezel
        className="h-full transition-transform duration-700 ease-spring group-hover:-translate-y-1.5 motion-reduce:transition-none"
        innerClassName="flex h-full flex-col gap-4 overflow-hidden p-2"
      >
        <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
          {trivia.coverPath ? (
            <Image
              src={mediaUrl(trivia.coverPath)}
              alt=""
              fill
              unoptimized
              sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
              className="object-cover transition-transform duration-700 ease-spring group-hover:scale-105 motion-reduce:transition-none"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-primary">
              <Equalizer bars={7} className="h-12" />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 px-3 pb-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 font-display text-2xl font-bold tracking-tight break-words">{trivia.title}</h3>
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-colors duration-500 group-hover:bg-primary group-hover:text-primary-foreground"
            >
              <ArrowUpRight className="size-4" />
            </span>
          </div>
          {trivia.description && <p className="line-clamp-2 text-muted-foreground">{trivia.description}</p>}
          <p className="mt-auto pt-2 text-sm text-muted-foreground">{HOME_COPY.questions(trivia.questionCount)}</p>
        </div>
      </Bezel>
    </Link>
  );
}
