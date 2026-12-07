import { ArrowUpRight, ImageIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { mediaUrl } from "@/features/media/lib/paths";
import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Bezel } from "@/shared/components/brand/surface/Bezel";
import { Tag, TagDot } from "@/shared/components/brand/tag/Tag";
import { Reveal } from "@/shared/components/motion/Reveal";

import { TRIVIA_COPY } from "../../copy";
import { triviaBuilderPath } from "../../lib/paths";
import type { TriviaListItem } from "../../types/trivia";

import { TriviaRowActions } from "./TriviaRowActions";

const copy = TRIVIA_COPY.list;
const dateFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });

/** The admin's trivias as an editorial index: cover, big title, status, question count and actions. */
export function TriviaList({ trivias }: { trivias: TriviaListItem[] }) {
  if (trivias.length === 0) {
    return (
      <Bezel innerClassName="flex min-h-56 flex-col items-start justify-end gap-6 p-6 sm:p-8">
        <Equalizer bars={5} className="h-10 text-primary" />
        <p className="max-w-lg font-display text-2xl font-semibold text-balance sm:text-3xl">{copy.empty}</p>
      </Bezel>
    );
  }

  return (
    <Reveal items="li" stagger={0.06}>
      <ul className="flex flex-col gap-1 border-t pt-2">
        {trivias.map((trivia) => (
          <li
            key={trivia.id}
            className="group/row relative flex items-center gap-4 rounded-lg p-3 transition-colors duration-500 ease-spring has-[a:hover]:bg-muted sm:gap-6 sm:p-4"
          >
            <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground sm:size-20">
              {trivia.coverPath ? (
                <Image
                  src={mediaUrl(trivia.coverPath)}
                  alt=""
                  fill
                  unoptimized
                  sizes="80px"
                  className="object-cover transition-transform duration-700 ease-spring group-has-[a:hover]/row:scale-110 motion-reduce:transition-none"
                />
              ) : (
                <ImageIcon aria-hidden="true" className="size-6" />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Link
                href={triviaBuilderPath(trivia.id)}
                className="truncate font-display text-xl font-bold tracking-tight after:absolute after:inset-0 sm:text-3xl"
                aria-label={`${copy.edit}: ${trivia.title}`}
              >
                {trivia.title}
              </Link>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {trivia.status === "published" ? (
                  <Tag variant="accent">
                    <TagDot />
                    {TRIVIA_COPY.status.published}
                  </Tag>
                ) : (
                  <Tag>{TRIVIA_COPY.status.draft}</Tag>
                )}
                <span className="tabular-nums">{copy.questionCount(trivia.questionCount)}</span>
                <span className="hidden sm:inline">· {copy.updated(dateFormat.format(trivia.updatedAt))}</span>
              </div>
            </div>
            <TriviaRowActions id={trivia.id} title={trivia.title} status={trivia.status} />
            <span
              aria-hidden="true"
              className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 transition-[opacity,scale,rotate] duration-500 ease-spring group-has-[a:hover]/row:scale-110 group-has-[a:hover]/row:rotate-45 group-has-[a:hover]/row:opacity-100 sm:flex"
            >
              <ArrowUpRight className="size-5" />
            </span>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
