// @vitest-environment node
import { randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { readyDraft, readyQuestion } from "@/features/trivia/test/fixtures";
import { DEFAULT_SETTINGS } from "@/features/trivia/types/customization";
import { playAnswers, plays, trivias } from "@/shared/lib/db/schema";
import { createTestDb, type TestDb } from "@/test/db";

import { PLAY_COPY } from "../copy";
import { ANSWER_GRACE_MS } from "../lib/scoring";
import { seedTrivia, seedUser } from "../test/seed";
import type { StartedPlay } from "../types/play";

import { answerQuestion, finishPlay, showQuestion, startPlay } from "./actions";
import { MAX_PLAY_STARTS, RESUME_WINDOW_MS } from "./throttle";

let db: TestDb;
let cleanup: () => void;
const getPlayer = vi.fn();
const updateTag = vi.fn();

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/features/players/server/identity", () => ({ getPlayer: () => getPlayer() }));
// `getPublishedTrivia` is cached with 'use cache'; the actions use the uncached reader, which needs nothing mocked.
vi.mock("next/cache", () => ({ cacheTag: () => undefined, cacheLife: () => undefined, updateTag: (tag: string) => updateTag(tag) }));

const GENERIC = { ok: false, error: PLAY_COPY.errors.generic };
const T0 = new Date("2026-12-07T12:00:00Z").getTime();
const ANA = { id: "ana", name: "Ana", isGuest: true };
const BETO = { id: "beto", name: "Beto", isGuest: false };

function at(ms: number) {
  vi.setSystemTime(T0 + ms);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  ({ db, cleanup } = await createTestDb());
  await seedUser(db, ANA.id, ANA.name);
  await seedUser(db, BETO.id, BETO.name);
  getPlayer.mockResolvedValue(ANA);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

async function started(triviaId: string): Promise<StartedPlay> {
  const result = await startPlay({ triviaId });
  if (!result.ok) throw new Error(result.error);
  return result.play;
}

const correctOf = (draft: ReturnType<typeof readyDraft>, questionId: string) => draft.questions.find((question) => question.id === questionId)?.correctOptionId ?? null;
const wrongOf = (draft: ReturnType<typeof readyDraft>, questionId: string) =>
  draft.questions.find((question) => question.id === questionId)?.options.find((option) => option.id !== correctOf(draft, questionId))?.id ?? null;

describe("startPlay", () => {
  it("returns the questions without the answer key and records a ranked play", async () => {
    const draft = await seedTrivia(db);
    const play = await started(draft.id);
    expect(play.questions.map((question) => question.id)).toEqual(draft.questions.map((question) => question.id));
    expect(JSON.stringify(play)).not.toContain("correct");
    expect(play).toMatchObject({ answered: [], current: null, score: 0, isRanked: true });
    const [row] = await db.select().from(plays).where(eq(plays.id, play.playId));
    expect(row).toMatchObject({ userId: "ana", displayName: "Ana", isRanked: true, finishedAt: null, startedAt: T0 });
  });

  it("refuses a visitor without a session, a draft, an unknown trivia and malformed input", async () => {
    const published = await seedTrivia(db);
    const draft = await seedTrivia(db, readyDraft({ slug: "borrador" }), "draft");
    getPlayer.mockResolvedValueOnce(null);
    await expect(startPlay({ triviaId: published.id })).resolves.toEqual(GENERIC);
    await expect(startPlay({ triviaId: draft.id })).resolves.toEqual({ ok: false, error: PLAY_COPY.errors.notAvailable });
    await expect(startPlay({ triviaId: randomUUID() })).resolves.toEqual({ ok: false, error: PLAY_COPY.errors.notAvailable });
    await expect(startPlay({ triviaId: "x" })).resolves.toEqual(GENERIC);
    expect(await db.select().from(plays)).toHaveLength(0);
  });

  it("refuses a published trivia without questions", async () => {
    const draft = await seedTrivia(db, readyDraft({ questions: [] }));
    await expect(startPlay({ triviaId: draft.id })).resolves.toEqual({ ok: false, error: PLAY_COPY.errors.notAvailable });
  });

  it("resumes the player's unfinished play with the same order and clock", async () => {
    const draft = await seedTrivia(db, readyDraft({ settings: { ...structuredClone(DEFAULT_SETTINGS), shuffleQuestions: true, shuffleOptions: true } }));
    const first = await started(draft.id);
    const [q1, q2] = first.questions;
    await showQuestion({ playId: first.playId, questionId: q1!.id });
    at(2000);
    await answerQuestion({ playId: first.playId, questionId: q1!.id, optionId: correctOf(draft, q1!.id) });
    at(3000);
    await showQuestion({ playId: first.playId, questionId: q2!.id });

    at(7000);
    const resumed = await started(draft.id);
    expect(resumed.playId).toBe(first.playId);
    expect(resumed.questions).toEqual(first.questions);
    expect(resumed.answered).toEqual([expect.objectContaining({ questionId: q1!.id, isCorrect: true, correctOptionId: correctOf(draft, q1!.id) })]);
    expect(resumed.current).toEqual({ questionId: q2!.id, elapsedMs: 4000 });
    expect(resumed.score).toBeGreaterThan(1000);
  });

  it("starts over when the unfinished play is older than the resume window", async () => {
    const draft = await seedTrivia(db);
    const first = await started(draft.id);
    at(RESUME_WINDOW_MS + 1);
    const second = await started(draft.id);
    expect(second.playId).not.toBe(first.playId);
    expect(second.isRanked).toBe(false);
    const [old] = await db.select().from(plays).where(eq(plays.id, first.playId));
    expect(old).toMatchObject({ abandoned: true, isRanked: true, finishedAt: T0 + RESUME_WINDOW_MS + 1 });
  });

  it("stops a stale ranked play from taking answers, so another play can't feed it the answer key", async () => {
    const draft = await seedTrivia(db);
    const ranked = await started(draft.id);
    at(RESUME_WINDOW_MS);
    await expect(showQuestion({ playId: ranked.playId, questionId: ranked.questions[0]!.id })).resolves.toEqual(GENERIC);
  });

  it("marks a second play as not ranked", async () => {
    const draft = await seedTrivia(db);
    const first = await playThrough(draft);
    expect(first.isRanked).toBe(true);
    const replay = await started(draft.id);
    expect(replay.isRanked).toBe(false);
    expect(await db.select().from(plays).where(eq(plays.isRanked, true))).toHaveLength(1);
  });

  it("keeps one ranked play even when two first plays start at once", async () => {
    const draft = await seedTrivia(db);
    const [a, b] = await Promise.all([startPlay({ triviaId: draft.id }), startPlay({ triviaId: draft.id })]);
    expect(a.ok && b.ok).toBe(true);
    // Both resume the same play: never a ranked and an unranked one open side by side.
    expect(a.ok && b.ok && a.play.playId === b.play.playId).toBe(true);
    expect(await db.select().from(plays)).toHaveLength(1);
    const ranked = await db
      .select()
      .from(plays)
      .where(and(eq(plays.userId, "ana"), eq(plays.isRanked, true)));
    expect(ranked).toHaveLength(1);
  });

  it(`refuses new play ${MAX_PLAY_STARTS + 1} in the window`, async () => {
    const draft = await seedTrivia(db);
    for (let index = 0; index < MAX_PLAY_STARTS; index += 1) {
      const play = await started(draft.id);
      // Finish it off the books so the next start is a new play, not a resume.
      await db.update(plays).set({ finishedAt: T0 }).where(eq(plays.id, play.playId));
    }
    await expect(startPlay({ triviaId: draft.id })).resolves.toEqual({ ok: false, error: PLAY_COPY.errors.tooMany });
  });
});

/** Shows and answers every question correctly, 1 s each, then finishes. */
async function playThrough(draft: ReturnType<typeof readyDraft>) {
  const play = await started(draft.id);
  for (const question of play.questions) {
    await showQuestion({ playId: play.playId, questionId: question.id });
    await answerQuestion({ playId: play.playId, questionId: question.id, optionId: correctOf(draft, question.id) });
  }
  const finished = await finishPlay({ playId: play.playId });
  if (!finished.ok) throw new Error(finished.error);
  return finished.result;
}

describe("showQuestion", () => {
  it("records the server time once and reports how long the question has run", async () => {
    const draft = await seedTrivia(db);
    const play = await started(draft.id);
    const questionId = play.questions[0]!.id;
    await expect(showQuestion({ playId: play.playId, questionId })).resolves.toEqual({ ok: true, elapsedMs: 0 });
    at(5000);
    await expect(showQuestion({ playId: play.playId, questionId })).resolves.toEqual({ ok: true, elapsedMs: 5000 });
    const [row] = await db.select().from(playAnswers);
    expect(row?.shownAt).toBe(T0);
  });

  it("refuses a question out of order, one from another trivia and another player's play", async () => {
    const draft = await seedTrivia(db);
    const other = await seedTrivia(db, readyDraft({ slug: "otra" }));
    const play = await started(draft.id);
    await expect(showQuestion({ playId: play.playId, questionId: play.questions[1]!.id })).resolves.toEqual(GENERIC);
    await expect(showQuestion({ playId: play.playId, questionId: other.questions[0]!.id })).resolves.toEqual(GENERIC);
    getPlayer.mockResolvedValue(BETO);
    await expect(showQuestion({ playId: play.playId, questionId: play.questions[0]!.id })).resolves.toEqual(GENERIC);
    expect(await db.select().from(playAnswers)).toHaveLength(0);
  });

  it("refuses once the trivia was unpublished", async () => {
    const draft = await seedTrivia(db);
    const play = await started(draft.id);
    await db.update(trivias).set({ status: "draft" }).where(eq(trivias.id, draft.id));
    await expect(showQuestion({ playId: play.playId, questionId: play.questions[0]!.id })).resolves.toEqual(GENERIC);
  });
});

describe("answerQuestion", () => {
  async function shownFirst() {
    const draft = await seedTrivia(db);
    const play = await started(draft.id);
    const questionId = play.questions[0]!.id;
    await showQuestion({ playId: play.playId, questionId });
    return { draft, play, questionId };
  }

  it("scores with the server's elapsed time and reveals the right option", async () => {
    const { draft, play, questionId } = await shownFirst();
    at(10_300);
    const result = await answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) });
    expect(result).toEqual({
      ok: true,
      outcome: { questionId, optionId: correctOf(draft, questionId), timedOut: false, isCorrect: true, points: 1250, correctOptionId: correctOf(draft, questionId) },
    });
    const [row] = await db.select().from(playAnswers);
    expect(row).toMatchObject({ answeredAt: T0 + 10_300, elapsedMs: 10_300, points: 1250, isCorrect: true });
  });

  it("ignores anything the client says about time: extra fields don't change the points", async () => {
    const { draft, play, questionId } = await shownFirst();
    at(10_300);
    const result = await answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId), elapsedMs: 0, answeredAt: T0, points: 99_999 });
    expect(result.ok && result.outcome.points).toBe(1250);
  });

  it("scores a wrong answer 0 and still reveals the right option", async () => {
    const { draft, play, questionId } = await shownFirst();
    const result = await answerQuestion({ playId: play.playId, questionId, optionId: wrongOf(draft, questionId) });
    expect(result.ok && result.outcome).toMatchObject({ isCorrect: false, points: 0, correctOptionId: correctOf(draft, questionId) });
  });

  it("records time up as unanswered with 0 points", async () => {
    const { play, questionId } = await shownFirst();
    at(20_000);
    const result = await answerQuestion({ playId: play.playId, questionId, optionId: null });
    expect(result.ok && result.outcome).toMatchObject({ optionId: null, timedOut: true, isCorrect: false, points: 0 });
    const [row] = await db.select().from(playAnswers);
    expect(row).toMatchObject({ optionId: null, points: 0, elapsedMs: 20_000 });
  });

  it("turns an answer that arrives after the timer into a time up", async () => {
    const { draft, play, questionId } = await shownFirst();
    at(20_000 + ANSWER_GRACE_MS + 1);
    const result = await answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) });
    expect(result.ok && result.outcome).toMatchObject({ optionId: null, timedOut: true, isCorrect: false, points: 0 });
  });

  it("refuses answering the same question twice", async () => {
    const { draft, play, questionId } = await shownFirst();
    await answerQuestion({ playId: play.playId, questionId, optionId: wrongOf(draft, questionId) });
    await expect(answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) })).resolves.toEqual(GENERIC);
    const [row] = await db.select().from(playAnswers);
    expect(row?.isCorrect).toBe(false);
  });

  it("lets only one of two parallel answers through", async () => {
    const { draft, play, questionId } = await shownFirst();
    const results = await Promise.all([
      answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) }),
      answerQuestion({ playId: play.playId, questionId, optionId: wrongOf(draft, questionId) }),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
  });

  it("refuses answering another player's play", async () => {
    const { draft, play, questionId } = await shownFirst();
    getPlayer.mockResolvedValue(BETO);
    await expect(answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) })).resolves.toEqual(GENERIC);
    getPlayer.mockResolvedValue(null);
    await expect(answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) })).resolves.toEqual(GENERIC);
  });

  it("refuses a question not shown yet, an option of another question and malformed input", async () => {
    const { draft, play, questionId } = await shownFirst();
    const second = play.questions[1]!.id;
    await expect(answerQuestion({ playId: play.playId, questionId: second, optionId: correctOf(draft, second) })).resolves.toEqual(GENERIC);
    await expect(answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, second) })).resolves.toEqual(GENERIC);
    await expect(answerQuestion({ playId: play.playId, questionId })).resolves.toEqual(GENERIC);
  });

  it("keeps correctness for the results when the trivia reveals only at the end", async () => {
    const draft = await seedTrivia(db, readyDraft({ settings: { ...structuredClone(DEFAULT_SETTINGS), revealMode: "end" } }));
    const play = await started(draft.id);
    const questionId = play.questions[0]!.id;
    await showQuestion({ playId: play.playId, questionId });
    const result = await answerQuestion({ playId: play.playId, questionId, optionId: correctOf(draft, questionId) });
    expect(result).toEqual({ ok: true, outcome: { questionId, optionId: correctOf(draft, questionId), timedOut: false } });
  });

  it("uses the question's own timer and points", async () => {
    const question = readyQuestion({ timerSeconds: 10, points: 200 });
    const draft = await seedTrivia(db, readyDraft({ questions: [question] }));
    const play = await started(draft.id);
    await showQuestion({ playId: play.playId, questionId: question.id });
    at(5300);
    const result = await answerQuestion({ playId: play.playId, questionId: question.id, optionId: question.correctOptionId });
    expect(result.ok && result.outcome.points).toBe(250);
  });
});

describe("finishPlay", () => {
  it("totals the recorded answers and returns the review with the answer key", async () => {
    const draft = await seedTrivia(db);
    const play = await started(draft.id);
    const [q1, q2, q3] = play.questions;
    await showQuestion({ playId: play.playId, questionId: q1!.id });
    await answerQuestion({ playId: play.playId, questionId: q1!.id, optionId: correctOf(draft, q1!.id) });
    await showQuestion({ playId: play.playId, questionId: q2!.id });
    at(4000);
    await answerQuestion({ playId: play.playId, questionId: q2!.id, optionId: wrongOf(draft, q2!.id) });
    await showQuestion({ playId: play.playId, questionId: q3!.id });
    at(24_000);
    await answerQuestion({ playId: play.playId, questionId: q3!.id, optionId: null });

    const result = await finishPlay({ playId: play.playId });
    expect(result).toEqual({
      ok: true,
      result: {
        score: 1500,
        correctCount: 1,
        questionCount: 3,
        totalMs: 24_000,
        isRanked: true,
        review: [
          { questionId: q1!.id, optionId: correctOf(draft, q1!.id), correctOptionId: correctOf(draft, q1!.id), isCorrect: true, points: 1500 },
          { questionId: q2!.id, optionId: wrongOf(draft, q2!.id), correctOptionId: correctOf(draft, q2!.id), isCorrect: false, points: 0 },
          { questionId: q3!.id, optionId: null, correctOptionId: correctOf(draft, q3!.id), isCorrect: false, points: 0 },
        ],
        leaderboard: { entries: [{ rank: 1, displayName: "Ana", score: 1500, correctCount: 1, totalMs: 24_000, isYou: true }], you: null },
      },
    });
    const [row] = await db.select().from(plays);
    expect(row).toMatchObject({ score: 1500, correctCount: 1, totalMs: 24_000, finishedAt: T0 + 24_000 });
    // Finishing again returns the same result.
    await expect(finishPlay({ playId: play.playId })).resolves.toEqual(result);
    expect(updateTag).toHaveBeenCalledTimes(1);
    expect(updateTag).toHaveBeenCalledWith(`leaderboard:${draft.id}`);
  });

  it("refuses while a question is unanswered, and another player's play", async () => {
    const draft = await seedTrivia(db);
    const play = await started(draft.id);
    await expect(finishPlay({ playId: play.playId })).resolves.toEqual(GENERIC);
    getPlayer.mockResolvedValue(BETO);
    await expect(finishPlay({ playId: play.playId })).resolves.toEqual(GENERIC);
    await expect(finishPlay({ playId: "x" })).resolves.toEqual(GENERIC);
  });

  it("refuses answers after the play is finished", async () => {
    const draft = await seedTrivia(db, readyDraft({ questions: [readyQuestion()] }));
    const result = await playThrough(draft);
    expect(result.isRanked).toBe(true);
    const [play] = await db.select().from(plays);
    await expect(showQuestion({ playId: play!.id, questionId: draft.questions[0]!.id })).resolves.toEqual(GENERIC);
  });

  it("reports a replay as not ranked", async () => {
    const draft = await seedTrivia(db, readyDraft({ questions: [readyQuestion()] }));
    await playThrough(draft);
    await expect(playThrough(draft)).resolves.toMatchObject({ isRanked: false, score: 1500 });
  });
});

describe("finishPlay leaderboard", () => {
  it("ranks by score, then less time, and marks only the player's entry", async () => {
    const draft = await seedTrivia(db, readyDraft({ questions: [readyQuestion()] }));
    const ana = await playThrough(draft);
    expect(ana.leaderboard?.entries).toEqual([{ rank: 1, displayName: "Ana", score: 1500, correctCount: 1, totalMs: 0, isYou: true }]);

    getPlayer.mockResolvedValue(BETO);
    const play = await started(draft.id);
    const question = play.questions[0]!;
    await showQuestion({ playId: play.playId, questionId: question.id });
    at(2000);
    await answerQuestion({ playId: play.playId, questionId: question.id, optionId: correctOf(draft, question.id) });
    const beto = await finishPlay({ playId: play.playId });
    expect(beto.ok && beto.result.leaderboard).toEqual({
      entries: [
        { rank: 1, displayName: "Ana", score: 1500, correctCount: 1, totalMs: 0, isYou: false },
        { rank: 2, displayName: "Beto", score: expect.any(Number), correctCount: 1, totalMs: 2000, isYou: true },
      ],
      you: null,
    });
    // Nothing on the board says who a player is.
    expect(JSON.stringify(beto)).not.toMatch(/beto"|ana"|playId|userId/);
  });

  it("shows a replay the board with the player's ranked entry, and doesn't refresh it", async () => {
    const draft = await seedTrivia(db, readyDraft({ questions: [readyQuestion()] }));
    await playThrough(draft);
    updateTag.mockClear();
    const replay = await playThrough(draft);
    expect(replay.isRanked).toBe(false);
    expect(replay.leaderboard?.entries).toEqual([expect.objectContaining({ displayName: "Ana", isYou: true })]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("leaves hidden entries off the board", async () => {
    const draft = await seedTrivia(db, readyDraft({ questions: [readyQuestion()] }));
    await playThrough(draft);
    await db.update(plays).set({ hidden: true });
    getPlayer.mockResolvedValue(BETO);
    const beto = await playThrough(draft);
    expect(beto.leaderboard?.entries.map((entry) => entry.displayName)).toEqual(["Beto"]);
  });
});
