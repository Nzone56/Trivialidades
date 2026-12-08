import { ArrowRight, Check, Pause, Play, X } from "lucide-react";
import Image from "next/image";

import { mediaUrl } from "@/features/media/lib/paths";
import { optionLabel } from "@/features/trivia/lib/customization";
import type { PublicOption, PublicQuestion } from "@/features/trivia/server/queries";
import type { Theme } from "@/features/trivia/types/customization";
import { cn } from "@/shared/lib/utils";

import { PLAY_COPY } from "../copy";
import { secondsLeft, TICK_SECONDS, timerFraction } from "../lib/timer";
import type { AnswerOutcome } from "../types/play";

import { ThemedButton } from "./ThemedButton";

const copy = PLAY_COPY.question;

export type QuestionPhase = "listening" | "answering" | "submitting" | "reveal";

interface QuestionViewProps {
  question: PublicQuestion;
  number: number;
  total: number;
  theme: Theme;
  phase: QuestionPhase;
  timerMs: number;
  remaining: number;
  /** Seconds until the options show (while listening). */
  optionsIn: number;
  selectedOptionId: string | null;
  outcome: AnswerOutcome | null;
  audio: { canPlay: boolean; isPlaying: boolean; onToggle(): void };
  error: string | null;
  isLast: boolean;
  onSelect(optionId: string): void;
  onNext(): void;
  /** Shown next to an error when the step can be tried again. */
  onRetry?: () => void;
}

type OptionLook = "idle" | "picked" | "correct" | "wrong" | "faded";

/** How an option looks: its answer color while playing; after answering, right/wrong when the trivia reveals each one. */
function optionLook(option: PublicOption, phase: QuestionPhase, selectedOptionId: string | null, outcome: AnswerOutcome | null): OptionLook {
  if (phase === "answering" || phase === "listening") return "idle";
  const picked = option.id === (outcome?.optionId ?? selectedOptionId);
  if (phase === "reveal" && outcome?.correctOptionId !== undefined) {
    if (option.id === outcome.correctOptionId) return "correct";
    return picked ? "wrong" : "faded";
  }
  return picked ? "picked" : "faded";
}

function revealMessage(outcome: AnswerOutcome): string {
  if (outcome.timedOut) return PLAY_COPY.reveal.timeUp;
  if (outcome.isCorrect === undefined) return PLAY_COPY.reveal.saved;
  return outcome.isCorrect ? PLAY_COPY.reveal.correct : PLAY_COPY.reveal.wrong;
}

/** One question: number and timer, prompt and image, the clip's play button, the options and, once answered, the reveal. */
export function QuestionView(props: QuestionViewProps) {
  const { question, number, total, theme, phase, timerMs, remaining, optionsIn, selectedOptionId, outcome, audio, error, isLast, onSelect, onNext, onRetry } = props;
  const seconds = secondsLeft(remaining);
  const isWarning = phase === "answering" && seconds <= TICK_SECONDS;
  const optionsVisible = phase !== "listening";
  const isGrid = theme.answerLayout === "grid";

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 pt-2 pb-6 sm:px-8 sm:pb-10">
      <div className="flex items-center justify-between gap-3 text-sm font-medium text-(--t-text-muted)">
        <span>{copy.of(number, total)}</span>
        <span role="timer" aria-label={copy.timeLeft(seconds)} className={cn("font-mono text-base tabular-nums", isWarning && "font-bold text-(--t-timer-warning)")}>
          {seconds} s
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-(--t-surface)" aria-hidden="true">
        <div
          className={cn("h-full origin-left rounded-full bg-(--t-timer)", isWarning && "bg-(--t-timer-warning)")}
          style={{ transform: `scaleX(${timerFraction(remaining, timerMs)})` }}
        />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-(--t-radius) bg-(--t-surface) p-4 text-center sm:p-6">
        {question.imagePath && (
          <div className="relative aspect-video w-full max-w-sm overflow-hidden rounded-(--t-radius-inner)">
            <Image src={mediaUrl(question.imagePath)} alt="" fill unoptimized sizes="(min-width: 640px) 384px, 90vw" className="object-cover" />
          </div>
        )}
        <h2 className="font-(family-name:--t-font-heading) text-2xl leading-tight font-bold text-balance sm:text-4xl">{question.prompt}</h2>
        {audio.canPlay && (
          <ThemedButton variant="surface" className="bg-(--t-bg-color)" onClick={audio.onToggle}>
            {audio.isPlaying ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
            {audio.isPlaying ? copy.pause : copy.replay}
          </ThemedButton>
        )}
        {!optionsVisible && <p className="text-sm text-(--t-text-muted)">{optionsIn > 0 ? copy.optionsIn(optionsIn) : copy.listening}</p>}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-(--t-radius-inner) bg-(--t-wrong) px-4 py-2 text-sm font-medium text-(--t-wrong-text)"
        >
          <p className="py-1">{error}</p>
          {onRetry && (
            <ThemedButton variant="ghost" className="shrink-0 text-(--t-wrong-text) hover:bg-transparent hover:underline" onClick={onRetry}>
              {PLAY_COPY.errors.retry}
            </ThemedButton>
          )}
        </div>
      )}

      {optionsVisible && (
        <ul aria-label={copy.options} className={cn("grid gap-3", isGrid ? "grid-cols-2" : "grid-cols-1")}>
          {question.options.map((option, index) => {
            const look = optionLook(option, phase, selectedOptionId, outcome);
            const label = optionLabel(theme.optionLabels, index);
            const position = (index % 6) + 1;
            return (
              <li key={option.id} className="min-w-0">
                <button
                  type="button"
                  disabled={phase !== "answering"}
                  aria-pressed={look !== "idle" && option.id === (outcome?.optionId ?? selectedOptionId)}
                  onClick={() => onSelect(option.id)}
                  style={look === "idle" || look === "picked" ? { backgroundColor: `var(--t-answer-${position})`, color: `var(--t-answer-text-${position})` } : undefined}
                  className={cn(
                    "flex h-full min-h-16 w-full min-w-0 cursor-pointer items-center gap-3 rounded-(--t-radius-inner) px-4 py-3 text-left font-semibold",
                    "transition-[filter,scale,opacity] duration-300 ease-spring hover:brightness-110 active:scale-97 motion-reduce:transition-none",
                    "focus-visible:ring-3 focus-visible:ring-(--t-text) focus-visible:ring-offset-2 focus-visible:ring-offset-(--t-bg-color) focus-visible:outline-none",
                    "disabled:cursor-default disabled:hover:brightness-100 disabled:active:scale-100",
                    look === "picked" && "ring-4 ring-(--t-text)",
                    look === "correct" && "bg-(--t-correct) text-(--t-correct-text)",
                    look === "wrong" && "bg-(--t-wrong) text-(--t-wrong-text)",
                    look === "faded" && "bg-(--t-surface) text-(--t-text-muted)"
                  )}
                >
                  {label && <span className="shrink-0 font-mono text-sm opacity-75">{label}</span>}
                  {option.imagePath && (
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-(--t-radius-inner)">
                      <Image src={mediaUrl(option.imagePath)} alt="" fill unoptimized sizes="48px" className="object-cover" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  {look === "correct" && <Check aria-hidden="true" className="size-5 shrink-0" />}
                  {look === "wrong" && <X aria-hidden="true" className="size-5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div aria-live="polite" className="empty:hidden">
        {phase === "submitting" && <p className="text-center text-sm text-(--t-text-muted)">{copy.sending}</p>}
        {phase === "reveal" && outcome && (
          <div className="flex items-center justify-between gap-3 rounded-(--t-radius) bg-(--t-surface) p-3 pl-5">
            <p className="min-w-0 font-(family-name:--t-font-heading) text-xl font-bold">
              {revealMessage(outcome)}
              {outcome.points !== undefined && outcome.points > 0 && <span className="ml-2 text-base text-(--t-accent)">{PLAY_COPY.reveal.points(outcome.points)}</span>}
            </p>
            <ThemedButton onClick={onNext} className="shrink-0">
              {isLast ? PLAY_COPY.reveal.results : PLAY_COPY.reveal.next}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ThemedButton>
          </div>
        )}
      </div>
    </section>
  );
}
