import { randomUUID } from "node:crypto";

import { readyDraft, readyQuestion } from "../test/fixtures";
import { DEFAULT_OPTION_COUNT, MAX_OPTIONS, MIN_OPTIONS } from "../types/trivia";

import { builderReducer, createOption, createQuestion, initBuilderState, moveItem, type BuilderState } from "./builderReducer";
import { triviaBuilderPath, triviaPublicPath } from "./paths";
import { describeProblem, publishProblems, questionProblems } from "./publishProblems";
import { slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
  it.each([
    ["¿Qué canción es? — Años 80", "que-cancion-es-anos-80"],
    ["  Rock   & Roll!! ", "rock-roll"],
    ["Ñandú Café", "nandu-cafe"],
    ["¿¡!?", "trivia"],
    ["", "trivia"],
  ])("%j → %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("cuts long titles without a trailing dash", () => {
    expect(slugify("abc def ghi", 4)).toBe("abc");
  });
});

describe("uniqueSlug", () => {
  it("keeps a free slug and numbers a taken one", () => {
    const taken = new Set(["rock", "rock-2"]);
    expect(uniqueSlug("pop", (slug) => taken.has(slug))).toBe("pop");
    expect(uniqueSlug("rock", (slug) => taken.has(slug))).toBe("rock-3");
  });

  it("keeps the suffix inside the max length", () => {
    expect(uniqueSlug("abcdef", (slug) => slug === "abcdef", 6)).toBe("abcd-2");
  });
});

describe("publishProblems", () => {
  it("is empty for a complete trivia", () => {
    expect(publishProblems(readyDraft())).toEqual([]);
  });

  it("asks for a title and at least one question", () => {
    expect(publishProblems({ title: "  ", questions: [] })).toEqual([{ kind: "title" }, { kind: "noQuestions" }]);
  });

  it("names each broken question, 1-based", () => {
    const missingCorrect = readyQuestion({ correctOptionId: null });
    const bare = readyQuestion({ prompt: " ", audioPath: null, audioDurationMs: null });
    expect(publishProblems(readyDraft({ questions: [readyQuestion(), missingCorrect, bare] }))).toEqual([
      { kind: "correct", question: 2 },
      { kind: "prompt", question: 3 },
      { kind: "audio", question: 3 },
    ]);
  });

  it("checks the option count and that every option has text or an image", () => {
    const one = readyQuestion();
    one.options = one.options.slice(0, 1);
    one.correctOptionId = one.options[0]?.id ?? null;
    expect(questionProblems(one)).toEqual(["optionCount"]);

    const seven = readyQuestion();
    seven.options = Array.from({ length: MAX_OPTIONS + 1 }, () => ({ id: randomUUID(), label: "x", imagePath: null }));
    seven.correctOptionId = seven.options[0]?.id ?? null;
    expect(questionProblems(seven)).toEqual(["optionCount"]);

    const blank = readyQuestion();
    blank.options = blank.options.map((option, index) => (index === 0 ? { ...option, label: " " } : option));
    expect(questionProblems(blank)).toEqual(["optionEmpty"]);
    blank.options = blank.options.map((option, index) => (index === 0 ? { ...option, imagePath: "images/x.webp" } : option));
    expect(questionProblems(blank)).toEqual([]);
  });

  it("refuses a correct id that is not one of the options", () => {
    expect(questionProblems(readyQuestion({ correctOptionId: randomUUID() }))).toEqual(["correct"]);
  });

  it("describes every problem in Spanish", () => {
    expect(describeProblem({ kind: "title" })).toMatch(/nombre/);
    expect(describeProblem({ kind: "noQuestions" })).toMatch(/pregunta/);
    expect(describeProblem({ kind: "correct", question: 2 })).toBe("Pregunta 2: marca la respuesta correcta.");
  });
});

describe("moveItem", () => {
  it("moves one item and leaves the input untouched", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(items, 2, 0)).toEqual(["c", "a", "b"]);
    expect(items).toEqual(["a", "b", "c"]);
  });

  it.each([
    [0, 0],
    [-1, 1],
    [0, 3],
  ])("ignores %i → %i", (from, to) => {
    expect(moveItem(["a", "b", "c"], from, to)).toEqual(["a", "b", "c"]);
  });
});

describe("builderReducer", () => {
  let n = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const start = (): BuilderState => initBuilderState(readyDraft({ title: "Pop", slug: "pop", questions: [] }), false);

  it("creates a question with empty options", () => {
    const question = createQuestion(newId);
    expect(question.options).toHaveLength(DEFAULT_OPTION_COUNT);
    expect(question).toMatchObject({ prompt: "", audioPath: null, correctOptionId: null });
    expect(createOption(newId)).toMatchObject({ label: "", imagePath: null });
    expect(question).toMatchObject({ timerSeconds: null, points: null, audio: { autoplay: true, allowReplay: true, optionsDelaySeconds: 0 } });
  });

  it("edits the customization and a question's overrides", () => {
    const question = createQuestion(newId);
    let state = builderReducer(start(), { type: "addQuestion", question });
    const theme = { ...state.draft.theme, radius: 4 };
    state = builderReducer(state, { type: "setCustomization", patch: { theme } });
    expect(state.draft.theme.radius).toBe(4);
    expect(state.draft.settings).toEqual(start().draft.settings);

    state = builderReducer(state, { type: "setQuestionSettings", questionId: question.id, patch: { timerSeconds: 45, audio: { ...question.audio, autoplay: false } } });
    expect(state.draft.questions[0]).toMatchObject({ timerSeconds: 45, points: null, audio: { autoplay: false } });
  });

  it("makes the slug follow the title until it is edited by hand", () => {
    let state = builderReducer(start(), { type: "setTitle", title: "Salsa Brava" });
    expect(state.draft.slug).toBe("salsa-brava");
    state = builderReducer(state, { type: "setSlug", slug: "salsa" });
    state = builderReducer(state, { type: "setTitle", title: "Otra cosa" });
    expect(state.draft).toMatchObject({ title: "Otra cosa", slug: "salsa" });
  });

  it("never moves a locked slug, nor a custom one loaded from the database", () => {
    const locked = initBuilderState(readyDraft({ title: "Pop", slug: "pop" }), true);
    expect(builderReducer(locked, { type: "setTitle", title: "Rock" }).draft.slug).toBe("pop");
    const custom = initBuilderState(readyDraft({ title: "Pop", slug: "mi-pop" }), false);
    expect(custom.slugFollowsTitle).toBe(false);
  });

  it("edits general fields", () => {
    let state = builderReducer(start(), { type: "setGeneral", field: "description", value: "Hola" });
    state = builderReducer(state, { type: "setGeneral", field: "coverPath", value: "images/a.webp" });
    state = builderReducer(state, { type: "setGeneral", field: "description", value: null });
    expect(state.draft).toMatchObject({ description: "", coverPath: "images/a.webp" });
  });

  it("adds, edits, reorders and removes questions", () => {
    const first = createQuestion(newId);
    const second = createQuestion(newId);
    let state = builderReducer(start(), { type: "addQuestion", question: first });
    state = builderReducer(state, { type: "addQuestion", question: second });
    state = builderReducer(state, { type: "setQuestion", questionId: first.id, field: "prompt", value: "¿Quién canta?" });
    state = builderReducer(state, { type: "setQuestion", questionId: first.id, field: "imagePath", value: "images/q.webp" });
    state = builderReducer(state, { type: "setQuestion", questionId: second.id, field: "prompt", value: null });
    state = builderReducer(state, { type: "setAudio", questionId: first.id, audio: { path: "audio/a.mp3", durationMs: 24000 } });
    expect(state.draft.questions[0]).toMatchObject({ prompt: "¿Quién canta?", imagePath: "images/q.webp", audioPath: "audio/a.mp3", audioDurationMs: 24000 });
    expect(state.draft.questions[1]?.prompt).toBe("");

    state = builderReducer(state, { type: "moveQuestion", from: 0, to: 1 });
    expect(state.draft.questions.map((question) => question.id)).toEqual([second.id, first.id]);

    state = builderReducer(state, { type: "setAudio", questionId: first.id, audio: null });
    expect(state.draft.questions[1]).toMatchObject({ audioPath: null, audioDurationMs: null });
    state = builderReducer(state, { type: "removeQuestion", questionId: second.id });
    expect(state.draft.questions.map((question) => question.id)).toEqual([first.id]);
  });

  it("keeps options between 2 and 6, and clears the correct answer when its option goes", () => {
    const question = createQuestion(newId);
    let state = builderReducer(start(), { type: "addQuestion", question });
    const target = question.options[0]?.id as string;
    state = builderReducer(state, { type: "setCorrect", questionId: question.id, optionId: target });
    state = builderReducer(state, { type: "setCorrect", questionId: question.id, optionId: "not-an-option" });
    expect(state.draft.questions[0]?.correctOptionId).toBe(target);

    state = builderReducer(state, { type: "setOption", questionId: question.id, optionId: target, field: "label", value: "Queen" });
    state = builderReducer(state, { type: "setOption", questionId: question.id, optionId: target, field: "imagePath", value: "images/o.webp" });
    state = builderReducer(state, { type: "setOption", questionId: question.id, optionId: target, field: "label", value: null });
    expect(state.draft.questions[0]?.options[0]).toMatchObject({ label: "", imagePath: "images/o.webp" });

    for (let i = 0; i < 5; i++) state = builderReducer(state, { type: "addOption", questionId: question.id, option: createOption(newId) });
    expect(state.draft.questions[0]?.options).toHaveLength(MAX_OPTIONS);

    state = builderReducer(state, { type: "removeOption", questionId: question.id, optionId: target });
    expect(state.draft.questions[0]?.correctOptionId).toBeNull();
    const remaining = () => state.draft.questions[0]?.options ?? [];
    while (remaining().length > MIN_OPTIONS) {
      state = builderReducer(state, { type: "removeOption", questionId: question.id, optionId: remaining()[0]?.id as string });
    }
    state = builderReducer(state, { type: "removeOption", questionId: question.id, optionId: remaining()[0]?.id as string });
    expect(remaining()).toHaveLength(MIN_OPTIONS);
  });

  it("keeps the correct answer when another option is removed, and leaves other questions alone", () => {
    const question = createQuestion(newId);
    const other = createQuestion(newId);
    let state = builderReducer(start(), { type: "addQuestion", question });
    state = builderReducer(state, { type: "addQuestion", question: other });
    const keep = question.options[0]?.id as string;
    state = builderReducer(state, { type: "setCorrect", questionId: question.id, optionId: keep });
    state = builderReducer(state, { type: "removeOption", questionId: question.id, optionId: question.options[1]?.id as string });
    expect(state.draft.questions[0]?.correctOptionId).toBe(keep);
    expect(state.draft.questions[1]).toBe(other);
  });

  it("resets to a given state", () => {
    const next = initBuilderState(readyDraft(), true);
    expect(builderReducer(start(), { type: "reset", state: next })).toBe(next);
  });
});

describe("paths", () => {
  it("builds panel and public paths", () => {
    expect(triviaBuilderPath("abc")).toBe("/admin/trivias/abc");
    expect(triviaPublicPath("rock")).toBe("/trivias/rock");
  });
});
