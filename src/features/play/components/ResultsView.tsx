import type { ReactNode } from "react";
import { Check, Minus, RotateCcw, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { mediaUrl } from "@/features/media/lib/paths";
import type { PublicQuestion } from "@/features/trivia/server/queries";
import type { Settings } from "@/features/trivia/types/customization";
import { cn } from "@/shared/lib/utils";

import { PLAY_COPY } from "../copy";
import type { PlayResult } from "../types/play";

import { ThemedButton } from "./ThemedButton";

const copy = PLAY_COPY.results;
const CONFETTI = Array.from({ length: 18 }, (_, index) => index);

interface ResultsViewProps {
  result: PlayResult;
  questions: PublicQuestion[];
  outro: Settings["outro"];
  backHref: string;
  backLabel: string;
  onPlayAgain(): void;
  /** Below the score: the leaderboard (#9). */
  children?: ReactNode;
}

/** Decorative falling confetti in the theme's accent and answer colors. CSS only; reduced motion hides it. */
function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden motion-safe:block">
      {CONFETTI.map((index) => (
        <span
          key={index}
          className="absolute -top-4 block h-3 w-2 rounded-xs motion-safe:animate-confetti"
          style={{
            left: `${(index * 53) % 100}%`,
            backgroundColor: index % 3 === 0 ? "var(--t-accent)" : `var(--t-answer-${(index % 6) + 1})`,
            animationDelay: `${(index % 6) * 0.45}s`,
            animationDuration: `${2.6 + (index % 4) * 0.5}s`,
          }}
        />
      ))}
    </div>
  );
}

/** The end of a play: score, correct count, the trivia's outro, a review of every answer, and what to do next. */
export function ResultsView({ result, questions, outro, backHref, backLabel, onPlayAgain, children }: ResultsViewProps) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  return (
    <section className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      {outro.confetti && <Confetti />}
      <div className="flex flex-col items-center gap-3 text-center">
        {outro.imagePath && (
          <div className="relative size-28 overflow-hidden rounded-(--t-radius) bg-(--t-surface) sm:size-36">
            <Image src={mediaUrl(outro.imagePath)} alt="" fill unoptimized sizes="144px" className="object-cover" />
          </div>
        )}
        <p className="text-xs font-medium tracking-widest text-(--t-text-muted) uppercase">{copy.score}</p>
        <p className="font-(family-name:--t-font-heading) text-headline font-bold text-(--t-accent) tabular-nums">{result.score.toLocaleString("es-CO")}</p>
        <p className="text-lg">{copy.correct(result.correctCount, result.questionCount)}</p>
        {outro.message && <p className="max-w-md text-pretty text-(--t-text-muted)">{outro.message}</p>}
        {!result.isRanked && <p className="max-w-md rounded-(--t-radius-inner) bg-(--t-surface) px-4 py-3 text-sm text-pretty">{copy.replayNote}</p>}
      </div>

      {children}

      <div className="flex flex-col gap-3">
        <h2 className="font-(family-name:--t-font-heading) text-xl font-bold">{copy.review}</h2>
        <ol className="flex flex-col gap-2">
          {result.review.map((item, index) => {
            const question = byId.get(item.questionId);
            const correctLabel = question?.options.find((option) => option.id === item.correctOptionId)?.label;
            const status = item.isCorrect ? copy.reviewCorrect : item.optionId === null ? copy.reviewTimeUp : copy.reviewWrong;
            const Icon = item.isCorrect ? Check : item.optionId === null ? Minus : X;
            return (
              <li key={item.questionId} className="flex items-start gap-3 rounded-(--t-radius-inner) bg-(--t-surface) p-3">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full",
                    item.isCorrect ? "bg-(--t-correct) text-(--t-correct-text)" : "bg-(--t-wrong) text-(--t-wrong-text)"
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="font-medium break-words">
                    {index + 1}. {question?.prompt}
                  </p>
                  <p className="text-sm text-(--t-text-muted)">
                    <span className="sr-only">{status}. </span>
                    {correctLabel && copy.answerWas(correctLabel)}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-sm tabular-nums">{item.points}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <ThemedButton size="lg" className="flex-1" onClick={onPlayAgain}>
          <RotateCcw aria-hidden="true" className="size-4" />
          {copy.playAgain}
        </ThemedButton>
        <ThemedButton asChild variant="surface" size="lg" className="flex-1">
          <Link href={backHref}>{backLabel}</Link>
        </ThemedButton>
      </div>
    </section>
  );
}
