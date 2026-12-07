import { randomUUID } from "node:crypto";

import { TRIVIA_COPY } from "../copy";
import { readyDraft, readyQuestion } from "../test/fixtures";

import { MAX_OPTIONS, triviaDraftSchema } from "./trivia";

const { errors } = TRIVIA_COPY;
const firstError = (input: unknown) => {
  const result = triviaDraftSchema.safeParse(input);
  return result.success ? null : result.error.issues[0]?.message;
};

describe("triviaDraftSchema", () => {
  it("accepts a complete draft and an empty one", () => {
    expect(triviaDraftSchema.safeParse(readyDraft()).success).toBe(true);
    expect(triviaDraftSchema.safeParse(readyDraft({ questions: [] })).success).toBe(true);
  });

  it("accepts an incomplete question: drafts may be unfinished", () => {
    const draft = readyDraft({ questions: [readyQuestion({ prompt: "", audioPath: null, audioDurationMs: null, correctOptionId: null, options: [] })] });
    expect(triviaDraftSchema.safeParse(draft).success).toBe(true);
  });

  it("trims text", () => {
    const parsed = triviaDraftSchema.parse(readyDraft({ title: "  Pop  ", description: " hola " }));
    expect(parsed).toMatchObject({ title: "Pop", description: "hola" });
  });

  it.each([
    ["an empty title", { title: "  " }, errors.titleRequired],
    ["a long title", { title: "x".repeat(121) }, errors.titleTooLong],
    ["a slug with capitals", { slug: "Rock" }, errors.slugInvalid],
    ["a slug with a trailing dash", { slug: "rock-" }, errors.slugInvalid],
    ["a long description", { description: "x".repeat(501) }, errors.descriptionTooLong],
    ["a cover outside the media store", { coverPath: "../etc/passwd" }, errors.badMedia],
    ["an audio file as cover", { coverPath: `audio/${randomUUID()}.mp3` }, errors.badMedia],
  ])("refuses %s", (_, overrides, message) => {
    expect(firstError(readyDraft(overrides))).toBe(message);
  });

  it("refuses a clip without its duration, or out of 5–45 s", () => {
    expect(firstError(readyDraft({ questions: [readyQuestion({ audioDurationMs: null })] }))).toBe(errors.badMedia);
    expect(firstError(readyDraft({ questions: [readyQuestion({ audioDurationMs: 60_000 })] }))).toBe(errors.badMedia);
    expect(firstError(readyDraft({ questions: [readyQuestion({ audioPath: `images/${randomUUID()}.webp` })] }))).toBe(errors.badMedia);
  });

  it("refuses a correct option that is not one of the question's options", () => {
    expect(firstError(readyDraft({ questions: [readyQuestion({ correctOptionId: randomUUID() })] }))).toBe(errors.badCorrect);
  });

  it("refuses more than 6 options", () => {
    const options = Array.from({ length: MAX_OPTIONS + 1 }, () => ({ id: randomUUID(), label: "x", imagePath: null }));
    expect(firstError(readyDraft({ questions: [readyQuestion({ options, correctOptionId: null })] }))).toBe(errors.tooManyOptions);
  });

  it("refuses repeated ids anywhere in the trivia", () => {
    const question = readyQuestion();
    expect(firstError(readyDraft({ questions: [question, { ...question }] }))).toBe(errors.duplicateIds);
    const draft = readyDraft();
    const clash = readyQuestion({ id: draft.id });
    expect(firstError({ ...draft, questions: [clash] })).toBe(errors.duplicateIds);
  });
});
