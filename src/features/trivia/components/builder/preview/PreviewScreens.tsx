import type { ComponentProps, CSSProperties } from "react";

import { mediaUrl } from "@/features/media/lib/paths";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../../copy";
import { optionLabel } from "../../../lib/customization";
import type { Intro, Settings, Theme } from "../../../types/customization";

/**
 * The preview's sample screens. They only read the `--t-*` variables their frame sets, so a theme edit restyles them
 * without new props. Plain `<img>`: the frame is a small, decorative preview of media already in the builder.
 */

const copy = TRIVIA_COPY.builder.preview;
const screenClass = "absolute inset-0 flex flex-col p-4 sm:p-6";
const headingClass = "font-(family-name:--t-font-heading) leading-tight tracking-tight";

export function IntroScreen({ intro, style }: { intro: Intro; style: CSSProperties }) {
  const images = intro.images.slice(0, intro.imageLayout === "slideshow" ? 1 : 3);
  return (
    <div style={style} className={cn(screenClass, "items-center justify-center gap-3 bg-(--t-bg-color) bg-(image:--t-bg-image) bg-(size:--t-bg-size) text-center")}>
      {images.length > 0 && (
        <div data-intro-item="" className="flex justify-center -space-x-4">
          {images.map((path, index) => (
            // eslint-disable-next-line @next/next/no-img-element -- see the note at the top of the file.
            <img
              key={path}
              src={mediaUrl(path)}
              alt=""
              className={cn("size-16 rounded-(--t-radius-inner) object-cover ring-2 ring-(--t-bg-color) sm:size-20", index === 1 && "-translate-y-2")}
            />
          ))}
        </div>
      )}
      {/* A fixed box: switching fonts changes the letters, not the layout around them. */}
      <p data-intro-title="" data-intro-item="" className={cn(headingClass, "line-clamp-2 flex h-16 items-center text-3xl font-bold sm:h-20 sm:text-4xl")}>
        {intro.title || copy.introFallback}
      </p>
      {intro.subtitle && (
        <p data-intro-item="" className="line-clamp-2 max-w-xs text-sm text-(--t-text-muted)">
          {intro.subtitle}
        </p>
      )}
      {intro.skippable && (
        <span data-intro-item="" className="absolute right-4 bottom-4 rounded-full px-3 py-1 text-xs ring-1 ring-(--t-text-muted)">
          {copy.skip}
        </span>
      )}
    </div>
  );
}

interface QuestionScreenProps extends ComponentProps<"div"> {
  theme: Theme;
  settings: Settings;
  /** The sample question's number. */
  number: number;
}

export function QuestionScreen({ theme, settings, number, className, ...props }: QuestionScreenProps) {
  const isGrid = theme.answerLayout === "grid";
  return (
    <div className={cn(screenClass, "gap-3", className)} {...props}>
      <div className="flex items-center justify-between text-xs font-medium text-(--t-text-muted)">
        <span>{copy.questionOf(number)}</span>
        <span className="font-mono tabular-nums">{settings.timerSeconds} s</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-(--t-surface)">
        <div className="h-full w-3/5 rounded-full bg-(--t-timer)" />
      </div>
      <div className="flex flex-1 items-center justify-center rounded-(--t-radius) bg-(--t-surface) p-3">
        <p className={cn(headingClass, "line-clamp-2 text-center text-xl font-bold sm:text-2xl")}>{copy.samplePrompt}</p>
      </div>
      <ul className={cn("grid gap-2", isGrid ? "grid-cols-2" : "grid-cols-1")}>
        {copy.sampleOptions.map((option, index) => {
          const label = optionLabel(theme.optionLabels, index);
          return (
            <li
              key={option}
              style={{ backgroundColor: `var(--t-answer-${index + 1})`, color: `var(--t-answer-text-${index + 1})` }}
              className={cn("flex min-w-0 items-center gap-2 rounded-(--t-radius-inner) px-3 text-sm font-semibold", isGrid ? "h-12" : "h-9")}
            >
              {label && <span className="shrink-0 font-mono text-xs opacity-70">{label}</span>}
              <span className="truncate">{option}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ResultsScreen({ settings }: { settings: Settings }) {
  const { outro } = settings;
  return (
    <div className={cn(screenClass, "items-center justify-center gap-3 text-center")}>
      {outro.imagePath && (
        // eslint-disable-next-line @next/next/no-img-element -- see the note at the top of the file.
        <img src={mediaUrl(outro.imagePath)} alt="" className="size-16 rounded-(--t-radius-inner) object-cover sm:size-20" />
      )}
      <p className="text-xs font-medium tracking-widest text-(--t-text-muted) uppercase">{copy.score}</p>
      <p className={cn(headingClass, "text-5xl font-bold text-(--t-accent) tabular-nums")}>{copy.sampleScore}</p>
      <p className="text-sm text-(--t-text-muted)">{copy.rank}</p>
      <p className="line-clamp-2 max-w-xs text-sm">{outro.message || copy.outroFallback}</p>
      <span className="mt-1 rounded-full bg-(--t-accent) px-4 py-2 text-sm font-semibold text-(--t-accent-text)">{copy.playAgain}</span>
      {outro.confetti && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex justify-around text-lg text-(--t-accent)">
          {["✦", "✧", "✦", "✧", "✦"].map((star, index) => (
            <span key={index} className={cn("motion-safe:animate-bounce", index % 2 === 1 && "pt-4")}>
              {star}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}
