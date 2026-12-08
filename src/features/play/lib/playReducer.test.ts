import type { PublicQuestion, PublicTrivia } from "@/features/trivia/server/queries";
import { DEFAULT_INTRO, DEFAULT_QUESTION_AUDIO, DEFAULT_SETTINGS, DEFAULT_THEME } from "@/features/trivia/types/customization";

import type { StartedPlay } from "../types/play";

import { createPreviewBackend } from "./backend";
import { currentOutcome, currentQuestion, initialPlayState, isInProgress, isLastQuestion, playReducer, type PlayEvent, type PlayState } from "./playReducer";
import { remainingMs, secondsLeft, tickBetween, timerFraction } from "./timer";

const question = (id: string): PublicQuestion => ({
  id,
  prompt: "¿Qué canción es?",
  imagePath: null,
  audioPath: null,
  audioDurationMs: null,
  timerSeconds: null,
  points: null,
  audio: DEFAULT_QUESTION_AUDIO,
  options: [
    { id: `${id}-a`, label: "A", imagePath: null },
    { id: `${id}-b`, label: "B", imagePath: null },
  ],
});

const play = (overrides: Partial<StartedPlay> = {}): StartedPlay => ({
  playId: "p",
  questions: [question("q1"), question("q2")],
  answered: [],
  current: null,
  score: 0,
  isRanked: true,
  ...overrides,
});

const run = (state: PlayState, ...events: PlayEvent[]) => events.reduce(playReducer, state);
const fresh = (flow = { intro: true, countdown: true }) => initialPlayState(flow);

describe("playReducer", () => {
  it("walks a whole play: intro, countdown, options, answer, reveal, next, results", () => {
    let state = run(fresh(), { type: "start" });
    expect(state.phase).toBe("starting");
    expect(isInProgress(state)).toBe(true);
    state = run(state, { type: "started", play: play() });
    expect(state.phase).toBe("intro");
    state = run(state, { type: "introDone" });
    expect(state.phase).toBe("countdown");
    state = run(state, { type: "countdownDone" }, { type: "optionsShown", elapsedMs: 0 });
    expect(state.phase).toBe("answering");
    state = run(state, { type: "select", optionId: "q1-a" });
    expect(state).toMatchObject({ phase: "submitting", selectedOptionId: "q1-a" });
    state = run(state, { type: "answered", outcome: { questionId: "q1", optionId: "q1-a", timedOut: false, isCorrect: true, points: 1200, correctOptionId: "q1-a" } });
    expect(state).toMatchObject({ phase: "reveal", score: 1200 });
    expect(currentOutcome(state)?.isCorrect).toBe(true);
    expect(isLastQuestion(state)).toBe(false);
    state = run(state, { type: "next" });
    expect(state).toMatchObject({ phase: "countdown", index: 1, selectedOptionId: null });
    expect(currentQuestion(state)?.id).toBe("q2");
    state = run(state, { type: "countdownDone" }, { type: "optionsShown", elapsedMs: 0 }, { type: "timeUp" });
    expect(state).toMatchObject({ phase: "submitting", selectedOptionId: null });
    state = run(state, { type: "answered", outcome: { questionId: "q2", optionId: null, timedOut: true, isCorrect: false, points: 0, correctOptionId: "q2-b" } });
    expect(isLastQuestion(state)).toBe(true);
    state = run(state, { type: "next" });
    expect(state.phase).toBe("finishing");
    const result = { score: 1200, correctCount: 1, questionCount: 2, totalMs: 1, isRanked: true, review: [], leaderboard: null };
    state = run(state, { type: "finish" }, { type: "finished", result });
    expect(state).toMatchObject({ phase: "results", result });
    expect(isInProgress(state)).toBe(false);
    expect(run(state, { type: "reset" })).toEqual({ ...fresh(), run: 1 });
  });

  it("skips the intro and the countdown when the trivia turns them off", () => {
    const state = run(fresh({ intro: false, countdown: false }), { type: "start" }, { type: "started", play: play() });
    expect(state.phase).toBe("listening");
  });

  it("resumes after a reload at the next question, without the intro", () => {
    const answered = [{ questionId: "q1", optionId: "q1-a", timedOut: false }];
    const state = run(fresh(), { type: "start" }, { type: "started", play: play({ answered, score: 0 }) });
    expect(state).toMatchObject({ phase: "countdown", index: 1 });
  });

  it("resumes in the middle of a question with its timer already running", () => {
    const state = run(fresh(), { type: "start" }, { type: "started", play: play({ current: { questionId: "q1", elapsedMs: 4000 } }) });
    expect(state).toMatchObject({ phase: "answering", index: 0, timerOffsetMs: 4000 });
  });

  it("goes straight to finishing when every question was answered before the reload", () => {
    const answered = ["q1", "q2"].map((questionId) => ({ questionId, optionId: null, timedOut: true }));
    expect(run(fresh(), { type: "start" }, { type: "started", play: play({ answered }) }).phase).toBe("finishing");
  });

  it("returns to the start screen when starting fails, and lets the player pick again when an answer fails", () => {
    expect(run(fresh(), { type: "start" }, { type: "failed", error: "x" })).toMatchObject({ phase: "ready", error: "x" });
    const answering = run(fresh({ intro: false, countdown: false }), { type: "start" }, { type: "started", play: play() }, { type: "optionsShown", elapsedMs: 0 });
    expect(run(answering, { type: "select", optionId: "q1-a" }, { type: "failed", error: "y" })).toMatchObject({
      phase: "answering",
      selectedOptionId: null,
      error: "y",
    });
    expect(run(answering, { type: "failed", error: "z" })).toMatchObject({ phase: "answering", error: "z" });
  });

  it("ignores events that don't belong to the current phase", () => {
    const state = fresh();
    for (const event of [
      { type: "introDone" },
      { type: "countdownDone" },
      { type: "optionsShown", elapsedMs: 1 },
      { type: "select", optionId: "x" },
      { type: "timeUp" },
      { type: "next" },
      { type: "finish" },
      { type: "started", play: play() },
      { type: "answered", outcome: { questionId: "q1", optionId: null, timedOut: true } },
      { type: "finished", result: { score: 0, correctCount: 0, questionCount: 0, totalMs: 0, isRanked: false, review: [], leaderboard: null } },
    ] satisfies PlayEvent[]) {
      expect(playReducer(state, event)).toBe(state);
    }
    const starting = run(state, { type: "start" });
    expect(playReducer(starting, { type: "start" })).toBe(starting);
    expect(currentOutcome(state)).toBeNull();
  });

  it("adds nothing to the score when the trivia reveals only at the end", () => {
    const state = run(
      fresh({ intro: false, countdown: false }),
      { type: "start" },
      { type: "started", play: play() },
      { type: "optionsShown", elapsedMs: 0 },
      { type: "select", optionId: "q1-a" },
      { type: "answered", outcome: { questionId: "q1", optionId: "q1-a", timedOut: false } }
    );
    expect(state.score).toBe(0);
  });
});

describe("timer", () => {
  it("counts down whole seconds", () => {
    expect(remainingMs(20_000, 4200)).toBe(15_800);
    expect(remainingMs(20_000, 25_000)).toBe(0);
    expect(secondsLeft(4200)).toBe(5);
    expect(secondsLeft(0)).toBe(0);
  });

  it("ticks once per second in the last five seconds only", () => {
    expect(tickBetween(6100, 5900)).toBeNull();
    expect(tickBetween(5100, 4900)).toBe(5);
    expect(tickBetween(4900, 4800)).toBeNull();
    expect(tickBetween(3100, 1900)).toBe(2);
    expect(tickBetween(100, 0)).toBeNull();
  });

  it("fills the bar between 1 and 0", () => {
    expect(timerFraction(10_000, 20_000)).toBe(0.5);
    expect(timerFraction(30_000, 20_000)).toBe(1);
    expect(timerFraction(5, 0)).toBe(0);
  });
});

describe("createPreviewBackend", () => {
  const trivia: PublicTrivia = {
    id: "t",
    slug: "t",
    title: "T",
    description: "",
    coverPath: null,
    theme: DEFAULT_THEME,
    intro: DEFAULT_INTRO,
    settings: DEFAULT_SETTINGS,
    questions: [question("q1"), question("q2")],
  };
  const key = new Map([
    ["q1", "q1-a"],
    ["q2", "q2-b"],
  ]);

  it("scores with the same rules as the server and saves nothing", async () => {
    let clock = 0;
    const backend = createPreviewBackend(trivia, key, () => clock);
    const started = await backend.start();
    expect(started).toMatchObject({ ok: true, play: { isRanked: false, answered: [] } });
    await backend.show("preview", "q1");
    clock = 300;
    await expect(backend.answer("preview", "q1", "q1-a")).resolves.toEqual({
      ok: true,
      outcome: { questionId: "q1", optionId: "q1-a", timedOut: false, isCorrect: true, points: 1500, correctOptionId: "q1-a" },
    });
    await expect(backend.answer("preview", "q1", "q1-a")).resolves.toMatchObject({ ok: false });
    await expect(backend.answer("preview", "q2", "q2-b")).resolves.toMatchObject({ ok: false });
    await backend.show("preview", "q2");
    clock = 5300;
    await expect(backend.show("preview", "q2")).resolves.toEqual({ ok: true, elapsedMs: 5000 });
    await backend.answer("preview", "q2", "q2-a");
    await expect(backend.finish("preview")).resolves.toMatchObject({ ok: true, result: { score: 1500, correctCount: 1, questionCount: 2, isRanked: false } });
  });

  it("hides correctness until the end when the trivia says so", async () => {
    const backend = createPreviewBackend({ ...trivia, settings: { ...DEFAULT_SETTINGS, revealMode: "end" } }, key, () => 0);
    await backend.start();
    await backend.show("preview", "q1");
    await expect(backend.answer("preview", "q1", "q1-a")).resolves.toEqual({ ok: true, outcome: { questionId: "q1", optionId: "q1-a", timedOut: false } });
  });
});
