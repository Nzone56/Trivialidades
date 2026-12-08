import { randomUUID } from "node:crypto";

import { DEFAULT_INTRO, DEFAULT_QUESTION_AUDIO, DEFAULT_SETTINGS, DEFAULT_THEME } from "../types/customization";
import type { QuestionDraft, TriviaDraft } from "../types/trivia";

export const imagePath = () => `images/${randomUUID()}.webp`;
export const audioPath = () => `audio/${randomUUID()}.mp3`;

/** A question that passes every publish rule: prompt, clip, 4 options, one correct. */
export function readyQuestion(overrides: Partial<QuestionDraft> = {}): QuestionDraft {
  const options = Array.from({ length: 4 }, (_, index) => ({ id: randomUUID(), label: `Opción ${index + 1}`, imagePath: null }));
  return {
    id: randomUUID(),
    prompt: "¿Qué canción es?",
    imagePath: null,
    audioPath: audioPath(),
    audioDurationMs: 24_000,
    options,
    correctOptionId: options[1]?.id ?? null,
    timerSeconds: null,
    points: null,
    audio: structuredClone(DEFAULT_QUESTION_AUDIO),
    ...overrides,
  };
}

export function readyDraft(overrides: Partial<TriviaDraft> = {}): TriviaDraft {
  return {
    id: randomUUID(),
    title: "Rock de los 80",
    slug: "rock-de-los-80",
    description: "",
    coverPath: null,
    theme: structuredClone(DEFAULT_THEME),
    intro: structuredClone(DEFAULT_INTRO),
    settings: structuredClone(DEFAULT_SETTINGS),
    questions: [readyQuestion(), readyQuestion(), readyQuestion()],
    ...overrides,
  };
}
