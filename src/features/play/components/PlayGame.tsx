"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { LogOut, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";

import { useUnsavedChangesWarning } from "@/features/trivia/hooks/useUnsavedChangesWarning";
import type { PublicTrivia } from "@/features/trivia/server/queries";
import { useGSAP } from "@/shared/lib/gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";

import { transitionScreens } from "../animations/screens";
import { PLAY_COPY } from "../copy";
import { useCountdown } from "../hooks/useCountdown";
import { useGameAudio } from "../hooks/useGameAudio";
import { useQuestionTimer } from "../hooks/useQuestionTimer";
import type { PlayBackend } from "../lib/backend";
import { currentOutcome, currentQuestion, initialPlayState, isInProgress, isLastQuestion, playReducer, type PlayState } from "../lib/playReducer";
import { questionRules } from "../lib/scoring";
import type { PlayResult } from "../types/play";

import { CountdownView } from "./CountdownView";
import { IntroView } from "./IntroView";
import { PlayStage } from "./PlayStage";
import { QuestionView } from "./QuestionView";
import { ResultsView } from "./ResultsView";
import { StartScreen } from "./StartScreen";
import { ThemedButton } from "./ThemedButton";

const COUNTDOWN_SECONDS = 3;

export interface PlayGameProps {
  trivia: PublicTrivia;
  backend: PlayBackend;
  playerName: string | null;
  isPreview: boolean;
  /** "Salir" and the results' second button. */
  exit: { href: string; label: string };
  /** Below the score on the results screen (the leaderboard, #9). */
  renderResults?: (result: PlayResult) => ReactNode;
}

/** Which screen is up; a change runs the trivia's transition. The question screen stays put from listening to reveal. */
function screenKey(state: PlayState): string {
  switch (state.phase) {
    case "ready":
    case "starting":
      return "start";
    case "intro":
      return "intro";
    case "countdown":
      return `countdown-${state.index}`;
    case "listening":
    case "answering":
    case "submitting":
    case "reveal":
      return `question-${state.index}`;
    case "finishing":
    case "results":
      return "results";
  }
}

/**
 * A play of one trivia, from "Comenzar" to the results. State lives in `playReducer`; this component runs its side
 * effects (backend calls, audio, timers) and renders the current screen inside the trivia's theme.
 */
export function PlayGame({ trivia, backend, playerName, isPreview, exit, renderResults }: PlayGameProps) {
  const { settings, intro, theme } = trivia;
  const [state, dispatch] = useReducer(playReducer, { intro: intro.enabled, countdown: settings.countdown }, initialPlayState);
  const audio = useGameAudio(settings.sounds);
  const question = currentQuestion(state);
  const rules = useMemo(() => (question ? questionRules(question, settings) : null), [question, settings]);
  const [showAttempt, setShowAttempt] = useState(0);
  const [finishAttempt, setFinishAttempt] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const key = screenKey(state);
  const { playId, phase, index, selectedOptionId } = state;
  const { effect, playClip, stopClip, preloadClip } = audio;

  useUnsavedChangesWarning(!isPreview && isInProgress(state), PLAY_COPY.controls.leaveConfirm);

  // One request per step at a time: an effect that runs twice (React's dev double-run) never sends a second answer.
  const inFlight = useRef(new Set<string>());
  const once = useCallback(<T,>(id: string, request: () => Promise<T>, onDone: (result: T) => void) => {
    if (inFlight.current.has(id)) return;
    inFlight.current.add(id);
    request()
      .then(onDone)
      .catch(() => dispatch({ type: "failed", error: PLAY_COPY.errors.generic }))
      .finally(() => inFlight.current.delete(id));
  }, []);

  // Start (or resume) the play.
  useEffect(() => {
    if (phase !== "starting") return;
    once("start", backend.start, (result) => dispatch(result.ok ? { type: "started", play: result.play } : { type: "failed", error: result.error }));
  }, [phase, backend, once]);

  // Intro music while the intro is up.
  useEffect(() => {
    if (phase !== "intro" || !intro.music) return;
    playClip(intro.music.path);
    return () => stopClip();
  }, [phase, intro.music, playClip, stopClip]);
  const introLeft = useCountdown(intro.durationSeconds, phase === "intro", `intro-${state.run}`, () => dispatch({ type: "introDone" }));
  const countdownLeft = useCountdown(COUNTDOWN_SECONDS, phase === "countdown", `countdown-${state.run}-${index}`, () => dispatch({ type: "countdownDone" }));

  // Listening: the clip plays (when the question autoplays) and the next one downloads in the background.
  useEffect(() => {
    if (phase !== "listening" || !question) return;
    if (question.audioPath && question.audio.autoplay) playClip(question.audioPath);
    const next = state.questions[index + 1];
    if (next?.audioPath) preloadClip(next.audioPath);
  }, [phase, question, index, state.questions, playClip, preloadClip]);

  // When the options appear, the server records the time this question's timer starts.
  const revealOptions = useCallback(() => {
    if (!playId || !question) return;
    const questionId = question.id;
    once(
      `show-${questionId}`,
      () => backend.show(playId, questionId),
      (result) => dispatch(result.ok ? { type: "optionsShown", elapsedMs: result.elapsedMs } : { type: "failed", error: result.error })
    );
  }, [backend, playId, question, once]);
  const optionsDelay = showAttempt > 0 ? 0 : (question?.audio.optionsDelaySeconds ?? 0);
  const optionsIn = useCountdown(optionsDelay, phase === "listening", `listening-${state.run}-${index}-${showAttempt}`, revealOptions);

  const remaining = useQuestionTimer({
    running: phase === "answering",
    runKey: `question-${state.run}-${index}`,
    timerMs: rules?.timerMs ?? 0,
    offsetMs: state.timerOffsetMs,
    onTick: () => effect("tick"),
    onTimeUp: () => dispatch({ type: "timeUp" }),
  });

  // Send the answer (or the time-up).
  useEffect(() => {
    if (phase !== "submitting" || !playId || !question) return;
    const questionId = question.id;
    once(
      `answer-${questionId}`,
      () => backend.answer(playId, questionId, selectedOptionId),
      (result) => dispatch(result.ok ? { type: "answered", outcome: result.outcome } : { type: "failed", error: result.error })
    );
  }, [phase, playId, question, selectedOptionId, backend, once]);

  // The reveal's sound: right, wrong or time up (nothing when correctness waits for the end).
  const outcome = currentOutcome(state);
  useEffect(() => {
    if (!outcome) return;
    if (outcome.timedOut) effect("timeUp");
    else if (outcome.isCorrect !== undefined) effect(outcome.isCorrect ? "correct" : "wrong");
  }, [outcome, effect]);

  // Close the play and fetch the results.
  useEffect(() => {
    if (phase !== "finishing" || !playId) return;
    stopClip();
    once(
      `finish-${finishAttempt}`,
      () => backend.finish(playId),
      (result) => dispatch(result.ok ? { type: "finished", result: result.result } : { type: "failed", error: result.error })
    );
  }, [phase, playId, backend, finishAttempt, stopClip, once]);

  useEffect(() => {
    if (phase === "results") effect("results");
  }, [phase, effect]);

  // The trivia's transition into each new screen (reduced motion: none).
  useGSAP(
    () => {
      const incoming = stage.current?.firstElementChild;
      if (!incoming) return;
      transitionScreens(null, incoming, { kind: settings.transition, speed: settings.transitionSpeed, reducedMotion: prefersReducedMotion() });
    },
    { scope: stage, dependencies: [key] }
  );

  const start = () => {
    audio.unlock();
    dispatch({ type: "start" });
  };
  const playAgain = () => {
    setShowAttempt(0);
    setFinishAttempt(0);
    dispatch({ type: "reset" });
    start();
  };
  const next = () => {
    setShowAttempt(0);
    dispatch({ type: "next" });
  };
  const toggleClip = () => {
    if (!question?.audioPath) return;
    if (audio.isClipPlaying) audio.pauseClip();
    else audio.playClip(question.audioPath);
  };

  const header = (
    <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-6">
      <p className="min-w-0 truncate text-sm font-medium text-(--t-text-muted)">
        {isPreview && <span className="mr-2 rounded-full bg-(--t-accent) px-2.5 py-1 text-xs font-semibold text-(--t-accent-text)">{PLAY_COPY.preview.badge}</span>}
        {trivia.title}
      </p>
      <div className="flex shrink-0 items-center gap-1">
        <ThemedButton
          variant="ghost"
          size="icon"
          aria-label={audio.muted ? PLAY_COPY.controls.unmute : PLAY_COPY.controls.mute}
          aria-pressed={audio.muted}
          onClick={() => audio.setMuted(!audio.muted)}
        >
          {audio.muted ? <VolumeX aria-hidden="true" className="size-5" /> : <Volume2 aria-hidden="true" className="size-5" />}
        </ThemedButton>
        <ThemedButton asChild variant="ghost" size="icon">
          <Link href={exit.href} aria-label={PLAY_COPY.controls.leave}>
            <LogOut aria-hidden="true" className="size-5" />
          </Link>
        </ThemedButton>
      </div>
    </header>
  );

  return (
    <PlayStage theme={theme} header={header}>
      <div ref={stage} className="relative flex flex-1 flex-col">
        <div key={key} className="relative flex flex-1 flex-col">
          {(phase === "ready" || phase === "starting") && (
            <StartScreen
              title={trivia.title}
              description={trivia.description}
              coverPath={trivia.coverPath}
              questionCount={trivia.questions.length}
              playerName={playerName}
              isPreview={isPreview}
              isStarting={phase === "starting"}
              error={state.error}
              onStart={start}
            />
          )}
          {phase === "intro" && (
            <IntroView
              intro={intro}
              title={trivia.title}
              backgroundColor={theme.colors.background}
              secondsLeft={introLeft}
              onSkip={() => dispatch({ type: "introDone" })}
            />
          )}
          {phase === "countdown" && <CountdownView secondsLeft={countdownLeft} number={index + 1} total={state.questions.length} />}
          {question && rules && (phase === "listening" || phase === "answering" || phase === "submitting" || phase === "reveal") && (
            <QuestionView
              question={question}
              number={index + 1}
              total={state.questions.length}
              theme={theme}
              phase={phase}
              timerMs={rules.timerMs}
              remaining={remaining}
              optionsIn={optionsIn}
              selectedOptionId={selectedOptionId}
              outcome={outcome}
              audio={{
                canPlay: Boolean(question.audioPath) && (question.audio.allowReplay || audio.isClipPlaying),
                isPlaying: audio.isClipPlaying,
                onToggle: toggleClip,
              }}
              error={state.error}
              isLast={isLastQuestion(state)}
              onSelect={(optionId) => dispatch({ type: "select", optionId })}
              onNext={next}
              onRetry={
                phase === "listening"
                  ? () => setShowAttempt((attempt) => attempt + 1)
                  : phase === "answering" && remaining === 0
                    ? () => dispatch({ type: "timeUp" })
                    : undefined
              }
            />
          )}
          {phase === "finishing" && (
            <section className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center" aria-live="polite">
              <p className="font-(family-name:--t-font-heading) text-2xl font-bold">{PLAY_COPY.results.finishing}</p>
              {state.error && (
                <>
                  <p role="alert" className="text-(--t-text-muted)">
                    {state.error}
                  </p>
                  <ThemedButton onClick={() => setFinishAttempt((attempt) => attempt + 1)}>{PLAY_COPY.errors.retry}</ThemedButton>
                </>
              )}
            </section>
          )}
          {phase === "results" && state.result && (
            <ResultsView result={state.result} questions={state.questions} outro={settings.outro} backHref={exit.href} backLabel={exit.label} onPlayAgain={playAgain}>
              {renderResults?.(state.result)}
            </ResultsView>
          )}
        </div>
      </div>
    </PlayStage>
  );
}
