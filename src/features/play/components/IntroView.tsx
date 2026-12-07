"use client";

import { useRef, type CSSProperties } from "react";
import Image from "next/image";

import { mediaUrl } from "@/features/media/lib/paths";
import { backgroundVars } from "@/features/trivia/lib/themeToCssVars";
import type { Intro } from "@/features/trivia/types/customization";
import { SplitText, useGSAP } from "@/shared/lib/gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";

import { introEntrance } from "../animations/screens";
import { PLAY_COPY } from "../copy";

import { ThemedButton } from "./ThemedButton";

interface IntroViewProps {
  intro: Intro;
  title: string;
  backgroundColor: string;
  secondsLeft: number;
  onSkip(): void;
}

/** The trivia's intro: its own background, title, subtitle and images, with the chosen entrance. Ends on its own. */
export function IntroView({ intro, title, backgroundColor, secondsLeft, onSkip }: IntroViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const style = backgroundVars(intro.background, backgroundColor) as CSSProperties;
  const images = intro.imageLayout === "slideshow" ? intro.images.slice(0, 1) : intro.images;

  useGSAP(
    () => {
      if (!root.current) return;
      const items = Array.from(root.current.querySelectorAll("[data-intro-item]"));
      const heading = root.current.querySelector("[data-intro-title]");
      const reducedMotion = prefersReducedMotion();
      const split = intro.entrance === "letters" && heading && !reducedMotion ? SplitText.create(heading, { type: "chars", mask: "chars" }) : null;
      introEntrance(items, intro.entrance, { reducedMotion, chars: split?.chars ?? [] });
    },
    { scope: root }
  );

  return (
    <section
      ref={root}
      style={style}
      className="relative flex flex-1 flex-col items-center justify-center gap-6 bg-(--t-bg-color) bg-(image:--t-bg-image) bg-(size:--t-bg-size) bg-center px-4 pt-10 pb-24 text-center sm:px-8"
    >
      {images.length > 0 && (
        <div data-intro-item="" className="flex flex-wrap justify-center gap-3">
          {images.map((path, index) => (
            <div
              key={path}
              className={cn(
                "relative size-24 overflow-hidden rounded-(--t-radius-inner) bg-(--t-surface) sm:size-32",
                images.length > 1 && index % 2 === 1 && "translate-y-3",
                intro.imageLayout === "slideshow" && "size-48 sm:size-64"
              )}
            >
              <Image src={mediaUrl(path)} alt="" fill unoptimized sizes="256px" className="object-cover" />
            </div>
          ))}
        </div>
      )}
      <h2
        data-intro-title=""
        data-intro-item=""
        className="max-w-3xl font-(family-name:--t-font-heading) text-5xl leading-none font-bold tracking-tight text-balance sm:text-7xl"
      >
        {intro.title || title}
      </h2>
      {intro.subtitle && (
        <p data-intro-item="" className="max-w-xl text-lg text-pretty text-(--t-text-muted)">
          {intro.subtitle}
        </p>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-4 pb-6 sm:px-8">
        <span className="font-mono text-sm text-(--t-text-muted) tabular-nums" aria-hidden="true">
          {secondsLeft} s
        </span>
        {intro.skippable && (
          <ThemedButton variant="surface" onClick={onSkip}>
            {PLAY_COPY.intro.skip}
          </ThemedButton>
        )}
      </div>
    </section>
  );
}
