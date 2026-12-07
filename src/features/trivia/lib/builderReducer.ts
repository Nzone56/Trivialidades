import { DEFAULT_QUESTION_AUDIO } from "../types/customization";
import { DEFAULT_OPTION_COUNT, MAX_OPTIONS, MIN_OPTIONS, type OptionDraft, type QuestionDraft, type TriviaDraft } from "../types/trivia";

import { slugify } from "./slug";

export interface BuilderState {
  draft: TriviaDraft;
  /** The slug follows the title until the admin edits it by hand or the trivia was published. */
  slugFollowsTitle: boolean;
}

type GeneralField = "description" | "coverPath";
type QuestionField = "prompt" | "imagePath";
/** The trivia-wide customization: look, intro, and game flow (sounds included). */
export type CustomizationPatch = Partial<Pick<TriviaDraft, "theme" | "intro" | "settings">>;
/** A question's overrides of the trivia's defaults. */
export type QuestionSettingsPatch = Partial<Pick<QuestionDraft, "timerSeconds" | "points" | "audio">>;

export type BuilderAction =
  | { type: "setTitle"; title: string }
  | { type: "setSlug"; slug: string }
  | { type: "setGeneral"; field: GeneralField; value: string | null }
  | { type: "addQuestion"; question: QuestionDraft }
  | { type: "removeQuestion"; questionId: string }
  | { type: "moveQuestion"; from: number; to: number }
  | { type: "setQuestion"; questionId: string; field: QuestionField; value: string | null }
  | { type: "setAudio"; questionId: string; audio: { path: string; durationMs: number } | null }
  | { type: "addOption"; questionId: string; option: OptionDraft }
  | { type: "removeOption"; questionId: string; optionId: string }
  | { type: "setOption"; questionId: string; optionId: string; field: "label" | "imagePath"; value: string | null }
  | { type: "setCorrect"; questionId: string; optionId: string }
  | { type: "setCustomization"; patch: CustomizationPatch }
  | { type: "setQuestionSettings"; questionId: string; patch: QuestionSettingsPatch }
  | { type: "reset"; state: BuilderState };

/** Moves one item, returning a new array. Out-of-range indexes leave it unchanged. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1) as [T];
  next.splice(to, 0, item);
  return next;
}

export function createOption(newId: () => string): OptionDraft {
  return { id: newId(), label: "", imagePath: null };
}

export function createQuestion(newId: () => string): QuestionDraft {
  return {
    id: newId(),
    prompt: "",
    imagePath: null,
    audioPath: null,
    audioDurationMs: null,
    options: Array.from({ length: DEFAULT_OPTION_COUNT }, () => createOption(newId)),
    correctOptionId: null,
    timerSeconds: null,
    points: null,
    audio: { ...DEFAULT_QUESTION_AUDIO },
  };
}

export function initBuilderState(draft: TriviaDraft, isSlugLocked: boolean): BuilderState {
  return { draft, slugFollowsTitle: !isSlugLocked && draft.slug === slugify(draft.title) };
}

function updateQuestion(state: BuilderState, questionId: string, update: (question: QuestionDraft) => QuestionDraft): BuilderState {
  return {
    ...state,
    draft: { ...state.draft, questions: state.draft.questions.map((question) => (question.id === questionId ? update(question) : question)) },
  };
}

/** Pure: every builder edit goes through here, so it can be tested without the UI. */
export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  const { draft } = state;
  switch (action.type) {
    case "setTitle":
      return { ...state, draft: { ...draft, title: action.title, slug: state.slugFollowsTitle ? slugify(action.title) : draft.slug } };
    case "setSlug":
      return { slugFollowsTitle: false, draft: { ...draft, slug: action.slug } };
    case "setGeneral":
      return { ...state, draft: { ...draft, [action.field]: action.field === "description" ? (action.value ?? "") : action.value } };
    case "addQuestion":
      return { ...state, draft: { ...draft, questions: [...draft.questions, action.question] } };
    case "removeQuestion":
      return { ...state, draft: { ...draft, questions: draft.questions.filter((question) => question.id !== action.questionId) } };
    case "moveQuestion":
      return { ...state, draft: { ...draft, questions: moveItem(draft.questions, action.from, action.to) } };
    case "setQuestion":
      return updateQuestion(state, action.questionId, (question) => ({
        ...question,
        [action.field]: action.field === "prompt" ? (action.value ?? "") : action.value,
      }));
    case "setAudio":
      return updateQuestion(state, action.questionId, (question) => ({
        ...question,
        audioPath: action.audio?.path ?? null,
        audioDurationMs: action.audio?.durationMs ?? null,
      }));
    case "addOption":
      return updateQuestion(state, action.questionId, (question) =>
        question.options.length >= MAX_OPTIONS ? question : { ...question, options: [...question.options, action.option] }
      );
    case "removeOption":
      return updateQuestion(state, action.questionId, (question) =>
        question.options.length <= MIN_OPTIONS
          ? question
          : {
              ...question,
              options: question.options.filter((option) => option.id !== action.optionId),
              correctOptionId: question.correctOptionId === action.optionId ? null : question.correctOptionId,
            }
      );
    case "setOption":
      return updateQuestion(state, action.questionId, (question) => ({
        ...question,
        options: question.options.map((option) =>
          option.id === action.optionId ? { ...option, [action.field]: action.field === "label" ? (action.value ?? "") : action.value } : option
        ),
      }));
    case "setCorrect":
      return updateQuestion(state, action.questionId, (question) =>
        question.options.some((option) => option.id === action.optionId) ? { ...question, correctOptionId: action.optionId } : question
      );
    case "setCustomization":
      return { ...state, draft: { ...draft, ...action.patch } };
    case "setQuestionSettings":
      return updateQuestion(state, action.questionId, (question) => ({ ...question, ...action.patch }));
    case "reset":
      return action.state;
  }
}
