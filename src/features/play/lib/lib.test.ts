import { applyLayout, buildLayout, shuffle } from "./layout";
import { ANSWER_GRACE_MS, LATENCY_ALLOWANCE_MS, isLate, questionRules, scoreAnswer, speedBonus, totalAnswers } from "./scoring";

const rules = { timerMs: 20_000, points: 1000, speedBonus: true };

describe("questionRules", () => {
  const settings = { timerSeconds: 20, points: 1000, speedBonus: true };

  it("uses the trivia's defaults when the question has no overrides", () => {
    expect(questionRules({ timerSeconds: null, points: null }, settings)).toEqual({ timerMs: 20_000, points: 1000, speedBonus: true });
  });

  it("prefers the question's own timer and points", () => {
    expect(questionRules({ timerSeconds: 8, points: 250 }, { ...settings, speedBonus: false })).toEqual({ timerMs: 8000, points: 250, speedBonus: false });
  });
});

describe("scoreAnswer", () => {
  it("gives base points plus the full bonus for an instant correct answer", () => {
    expect(scoreAnswer("a", "a", 0, rules)).toEqual({ isCorrect: true, timedOut: false, points: 1500, elapsedMs: 0 });
  });

  it("forgives the latency allowance before the bonus starts to drop", () => {
    expect(speedBonus(LATENCY_ALLOWANCE_MS, rules)).toBe(500);
  });

  it("halves the bonus at half time and gives none at the buzzer", () => {
    expect(speedBonus(10_000 + LATENCY_ALLOWANCE_MS, rules)).toBe(250);
    expect(scoreAnswer("a", "a", 20_000 + LATENCY_ALLOWANCE_MS, rules).points).toBe(1000);
  });

  it("gives no bonus when the trivia turns it off", () => {
    expect(scoreAnswer("a", "a", 0, { ...rules, speedBonus: false }).points).toBe(1000);
  });

  it("scores a wrong answer 0", () => {
    expect(scoreAnswer("b", "a", 1000, rules)).toEqual({ isCorrect: false, timedOut: false, points: 0, elapsedMs: 1000 });
  });

  it("records a null option as time up with 0 points", () => {
    expect(scoreAnswer(null, "a", 20_000, rules)).toEqual({ isCorrect: false, timedOut: true, points: 0, elapsedMs: 20_000 });
  });

  it("counts a correct answer within the grace, and treats a later one as time up", () => {
    expect(scoreAnswer("a", "a", 20_000 + ANSWER_GRACE_MS, rules)).toMatchObject({ isCorrect: true, timedOut: false, elapsedMs: 20_000 });
    expect(scoreAnswer("a", "a", 20_000 + ANSWER_GRACE_MS + 1, rules)).toMatchObject({ isCorrect: false, timedOut: true, points: 0 });
    expect(isLate(20_000 + ANSWER_GRACE_MS + 1, 20_000)).toBe(true);
  });

  it("treats a negative time (clock skew) as zero", () => {
    expect(scoreAnswer("a", "a", -500, rules)).toMatchObject({ points: 1500, elapsedMs: 0 });
  });

  it("never matches when the question has no answer key", () => {
    expect(scoreAnswer("a", null, 0, rules).isCorrect).toBe(false);
  });
});

describe("totalAnswers", () => {
  it("sums points, correct answers and time", () => {
    expect(
      totalAnswers([
        { points: 1200, isCorrect: true, elapsedMs: 3000 },
        { points: 0, isCorrect: false, elapsedMs: 20_000 },
      ])
    ).toEqual({ score: 1200, correctCount: 1, totalMs: 23_000 });
    expect(totalAnswers([])).toEqual({ score: 0, correctCount: 0, totalMs: 0 });
  });
});

describe("layout", () => {
  const questions = [
    { id: "q1", options: [{ id: "a" }, { id: "b" }, { id: "c" }] },
    { id: "q2", options: [{ id: "d" }, { id: "e" }] },
  ];

  it("shuffles into a new array with the same items", () => {
    const items = [1, 2, 3, 4];
    const result = shuffle(items, () => 0);
    expect(result).toEqual([2, 3, 4, 1]);
    expect(items).toEqual([1, 2, 3, 4]);
  });

  it("keeps the trivia's order without shuffling", () => {
    expect(buildLayout(questions, { shuffleQuestions: false, shuffleOptions: false })).toEqual([
      { questionId: "q1", optionIds: ["a", "b", "c"] },
      { questionId: "q2", optionIds: ["d", "e"] },
    ]);
  });

  it("shuffles questions and options when asked", () => {
    expect(buildLayout(questions, { shuffleQuestions: true, shuffleOptions: true }, () => 0)).toEqual([
      { questionId: "q2", optionIds: ["e", "d"] },
      { questionId: "q1", optionIds: ["b", "c", "a"] },
    ]);
  });

  it("applies a layout and skips questions and options removed since", () => {
    const layout = [
      { questionId: "q2", optionIds: ["e", "gone", "d"] },
      { questionId: "deleted", optionIds: ["x"] },
      { questionId: "q1", optionIds: ["c", "a", "b"] },
    ];
    expect(applyLayout(questions, layout)).toEqual([
      { id: "q2", options: [{ id: "e" }, { id: "d" }] },
      { id: "q1", options: [{ id: "c" }, { id: "a" }, { id: "b" }] },
    ]);
  });
});
