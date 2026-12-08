import type { ReactNode } from "react";
import { ArrowDown } from "lucide-react";

import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Marquee } from "@/shared/components/brand/decor/Marquee";
import { Bezel } from "@/shared/components/brand/surface/Bezel";
import { Tag } from "@/shared/components/brand/tag/Tag";
import { Reveal } from "@/shared/components/motion/Reveal";
import { ScrubWords } from "@/shared/components/motion/ScrubWords";
import { SplitReveal } from "@/shared/components/motion/SplitReveal";
import { cn } from "@/shared/lib/utils";

import { HOME_COPY } from "../copy";

const [wordTop, wordBottom] = HOME_COPY.wordmark;

/** The public home: wordmark hero, genres band, the published trivias, the idea and how to play. */
export function HomeView({ trivias }: { /** The trivia grid (streamed in its own Suspense boundary). */ trivias: ReactNode }) {
  return (
    <main className="relative w-full max-w-full flex-1 overflow-x-clip">
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-5 sm:px-8 sm:pt-7">
        <span className="font-display text-lg font-bold tracking-tight">{HOME_COPY.title}</span>
        <PillButton asChild variant="outline" size="sm">
          <a href="#trivias">
            {HOME_COPY.browse}
            <PillIcon>
              <ArrowDown className="size-4" />
            </PillIcon>
          </a>
        </PillButton>
      </header>

      <section className="flex min-h-dvh flex-col justify-between gap-10 px-4 pt-24 pb-8 sm:px-8 sm:pt-28">
        <h1 className="sr-only">{HOME_COPY.title}</h1>
        <SplitReveal aria-hidden="true" className="font-display text-display font-extrabold">
          {wordTop}
        </SplitReveal>

        <Reveal delay={0.6} onScroll={false} className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-sm text-lg text-pretty text-muted-foreground sm:text-xl">{HOME_COPY.lead}</p>
          <Equalizer bars={7} className="h-12 text-primary sm:h-16" />
        </Reveal>

        <div className="flex items-end justify-between gap-4">
          <span className="hidden items-center gap-2 pb-4 text-sm text-muted-foreground sm:flex">
            <ArrowDown aria-hidden="true" className="size-4 motion-safe:animate-bounce" />
            {HOME_COPY.scrollHint}
          </span>
          <SplitReveal aria-hidden="true" delay={0.15} className="ml-auto text-right font-display text-display font-extrabold text-primary">
            {wordBottom}
          </SplitReveal>
        </div>
      </section>

      <Marquee className="border-y py-6 sm:py-8">
        {HOME_COPY.genres.map((genre, index) => (
          <span key={genre} className="flex items-center">
            <span className={cn("px-5 font-display text-headline font-bold whitespace-nowrap sm:px-8", index % 2 === 1 && "hollow-type")}>{genre}</span>
            <span aria-hidden="true" className="size-3 rounded-full bg-primary" />
          </span>
        ))}
      </Marquee>

      <section id="trivias" aria-labelledby="trivias-title" className="flex scroll-mt-8 flex-col gap-10 px-4 py-20 sm:px-8 md:py-28">
        <div className="flex flex-col gap-5">
          <Tag>{HOME_COPY.gridEyebrow}</Tag>
          <h2 id="trivias-title" className="max-w-4xl font-display text-headline font-bold text-balance">
            {HOME_COPY.gridTitle}
          </h2>
        </div>
        {trivias}
      </section>

      <section className="flex flex-col gap-8 px-4 py-28 sm:px-8 md:py-44">
        <Tag>{HOME_COPY.ideaEyebrow}</Tag>
        <ScrubWords className="max-w-6xl font-display text-statement font-semibold text-balance">{HOME_COPY.idea}</ScrubWords>
      </section>

      <section className="flex flex-col gap-10 px-4 pb-28 sm:px-8 md:pb-44">
        <div className="flex flex-col gap-5">
          <Tag>{HOME_COPY.stepsEyebrow}</Tag>
          <h2 className="max-w-4xl font-display text-headline font-bold text-balance">{HOME_COPY.stepsTitle}</h2>
        </div>
        <Reveal stagger={0.12} className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {HOME_COPY.steps.map((step, index) => (
            <Bezel
              key={step.title}
              tone={index === 1 ? "accent" : "default"}
              className="group transition-transform duration-700 ease-spring hover:-translate-y-1.5 motion-reduce:transition-none"
              innerClassName="flex min-h-72 flex-col justify-between gap-10 p-6 sm:p-8"
            >
              <span className="font-display text-headline font-extrabold text-primary tabular-nums">{index + 1}</span>
              <div className="flex flex-col gap-2">
                <h3 className="font-display text-3xl font-bold tracking-tight">{step.title}</h3>
                <p className="text-muted-foreground">{step.body}</p>
              </div>
            </Bezel>
          ))}
        </Reveal>
      </section>

      <footer className="flex flex-col gap-12 border-t px-4 pt-20 pb-8 sm:px-8">
        <p className="font-display text-headline font-extrabold text-balance">
          {HOME_COPY.closing} <Equalizer bars={4} className="h-10 text-primary sm:h-16" />
        </p>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span className="font-display font-bold text-foreground">{HOME_COPY.title}</span>
          <span>{HOME_COPY.footer}</span>
        </div>
      </footer>
    </main>
  );
}
