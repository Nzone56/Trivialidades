import type { PublicQuestion } from "@/features/trivia/server/queries";

import type { AnswerOutcome, PlayResult, StartedPlay } from "../types/play";

/**
 * The play screen's source of truth. Components only render it and dispatch events; every transition is here, pure.
 *
 * ready → starting → intro? → (countdown? → listening → answering → submitting → reveal)×N → finishing → results
 */
export type PlayPhase = "ready" | "starting" | "intro" | "countdown" | "listening" | "answering" | "submitting" | "reveal" | "finishing" | "results";

export interface PlayFlow {
  intro: boolean;
  countdown: boolean;
}

export interface PlayState {
  phase: PlayPhase;
  flow: PlayFlow;
  /** Counts plays started on this screen ("Jugar de nuevo" starts another), so each run's timers get fresh keys. */
  run: number;
  playId: string | null;
  questions: PublicQuestion[];
  isRanked: boolean;
  /** The current question (0-based). */
  index: number;
  /** One per answered question, in order. */
  answers: AnswerOutcome[];
  /** Running score, as far as the trivia reveals it. */
  score: number;
  /** How long the current question's timer had already run when its options showed (non-zero after a reload). */
  timerOffsetMs: number;
  selectedOptionId: string | null;
  result: PlayResult | null;
  error: string | null;
}

export type PlayEvent =
  | { type: "start" }
  | { type: "started"; play: StartedPlay }
  | { type: "failed"; error: string }
  | { type: "introDone" }
  | { type: "countdownDone" }
  | { type: "optionsShown"; elapsedMs: number }
  | { type: "select"; optionId: string }
  | { type: "timeUp" }
  | { type: "answered"; outcome: AnswerOutcome }
  | { type: "next" }
  | { type: "finish" }
  | { type: "finished"; result: PlayResult }
  | { type: "reset" };

export function initialPlayState(flow: PlayFlow): PlayState {
  return {
    phase: "ready",
    flow,
    run: 0,
    playId: null,
    questions: [],
    isRanked: false,
    index: 0,
    answers: [],
    score: 0,
    timerOffsetMs: 0,
    selectedOptionId: null,
    result: null,
    error: null,
  };
}

/** Where a question starts: the 3-2-1 when the trivia has it, else straight to listening. */
function questionStart(state: PlayState): PlayPhase {
  return state.flow.countdown ? "countdown" : "listening";
}

function afterStart(state: PlayState, play: StartedPlay): PlayState {
  const next: PlayState = {
    ...state,
    error: null,
    playId: play.playId,
    questions: play.questions,
    isRanked: play.isRanked,
    answers: play.answered,
    score: play.score,
    index: play.answered.length,
    timerOffsetMs: 0,
    selectedOptionId: null,
  };
  if (next.index >= play.questions.length) return { ...next, phase: "finishing" };
  // A reload in the middle of a question: its timer is already running on the server.
  if (play.current?.questionId === play.questions[next.index]?.id) return { ...next, phase: "answering", timerOffsetMs: play.current?.elapsedMs ?? 0 };
  if (play.answered.length === 0 && state.flow.intro) return { ...next, phase: "intro" };
  return { ...next, phase: questionStart(next) };
}

export function playReducer(state: PlayState, event: PlayEvent): PlayState {
  switch (event.type) {
    case "start":
      return state.phase === "ready" ? { ...state, phase: "starting", run: state.run + 1, error: null } : state;
    case "started":
      return state.phase === "starting" ? afterStart(state, event.play) : state;
    case "failed":
      // A failed start goes back to the start screen; a failed answer lets the player pick again; a failed finish retries.
      if (state.phase === "starting") return { ...state, phase: "ready", error: event.error };
      if (state.phase === "submitting") return { ...state, phase: "answering", selectedOptionId: null, error: event.error };
      return { ...state, error: event.error };
    case "introDone":
      return state.phase === "intro" ? { ...state, phase: questionStart(state) } : state;
    case "countdownDone":
      return state.phase === "countdown" ? { ...state, phase: "listening" } : state;
    case "optionsShown":
      return state.phase === "listening" ? { ...state, phase: "answering", timerOffsetMs: event.elapsedMs, error: null } : state;
    case "select":
      return state.phase === "answering" ? { ...state, phase: "submitting", selectedOptionId: event.optionId, error: null } : state;
    case "timeUp":
      return state.phase === "answering" ? { ...state, phase: "submitting", selectedOptionId: null, error: null } : state;
    case "answered":
      if (state.phase !== "submitting") return state;
      return { ...state, phase: "reveal", error: null, answers: [...state.answers, event.outcome], score: state.score + (event.outcome.points ?? 0) };
    case "next": {
      if (state.phase !== "reveal") return state;
      const index = state.index + 1;
      if (index >= state.questions.length) return { ...state, phase: "finishing", selectedOptionId: null };
      return { ...state, index, phase: questionStart(state), timerOffsetMs: 0, selectedOptionId: null };
    }
    case "finish":
      return state.phase === "finishing" ? { ...state, error: null } : state;
    case "finished":
      return state.phase === "finishing" ? { ...state, phase: "results", result: event.result, error: null } : state;
    case "reset":
      return { ...initialPlayState(state.flow), run: state.run };
  }
}

/** The current question, or null before the play starts and after the last one. */
export function currentQuestion(state: PlayState): PublicQuestion | null {
  return state.questions[state.index] ?? null;
}

/** The current question's answer, once answered. */
export function currentOutcome(state: PlayState): AnswerOutcome | null {
  const question = currentQuestion(state);
  return state.phase === "reveal" && question ? (state.answers.find((answer) => answer.questionId === question.id) ?? null) : null;
}

/** True while leaving would interrupt a play (between "Comenzar" and the results). */
export function isInProgress(state: PlayState): boolean {
  return state.phase !== "ready" && state.phase !== "results";
}

/** True when the current question is the play's last. */
export function isLastQuestion(state: PlayState): boolean {
  return state.index >= state.questions.length - 1;
}
