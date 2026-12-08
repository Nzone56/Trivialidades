import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { TRIVIA_COPY } from "../../copy";
import { readyDraft, readyQuestion } from "../../test/fixtures";
import type { ActionResult, TriviaDraft } from "../../types/trivia";

import { TriviaBuilder } from "./TriviaBuilder";

const saveTrivia = vi.fn<(draft: unknown) => Promise<ActionResult>>();
const setTriviaPublished = vi.fn<(id: unknown, published: boolean) => Promise<ActionResult>>();
const refresh = vi.fn();
const toast = { success: vi.fn(), error: vi.fn() };

vi.mock("../../server/actions", () => ({
  saveTrivia: (draft: unknown) => saveTrivia(draft),
  setTriviaPublished: (id: unknown, published: boolean) => setTriviaPublished(id, published),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { success: (m: string) => toast.success(m), error: (m: string) => toast.error(m) } }));
// The media pickers upload through their own (tested) hooks; here they only need to render.
vi.mock("@/features/media/server/actions", () => ({ uploadMedia: vi.fn() }));

const copy = TRIVIA_COPY.builder;
const DRAFT_META = { status: "draft", isSlugLocked: false } as const;

beforeEach(() => {
  saveTrivia.mockResolvedValue({ ok: true });
  setTriviaPublished.mockResolvedValue({ ok: true });
});
afterEach(() => vi.clearAllMocks());

describe("TriviaBuilder", () => {
  it("saves the edited draft whole, then has nothing left to save", async () => {
    const user = userEvent.setup();
    const draft = readyDraft({ title: "Pop", slug: "pop" });
    render(<TriviaBuilder initialDraft={draft} meta={DRAFT_META} />);
    expect(screen.getByRole("button", { name: copy.save })).toBeDisabled();

    const title = screen.getByLabelText(copy.general.title);
    await user.clear(title);
    await user.type(title, "Salsa Brava");
    expect(screen.getByText(copy.unsaved)).toBeInTheDocument();
    expect(screen.getByLabelText(copy.general.slug)).toHaveValue("salsa-brava");

    await user.click(screen.getByRole("button", { name: copy.save }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(copy.saved));
    expect(saveTrivia).toHaveBeenCalledWith({ ...draft, title: "Salsa Brava", slug: "salsa-brava" } satisfies TriviaDraft);
    expect(screen.getByRole("button", { name: copy.save })).toBeDisabled();
    expect(screen.queryByText(copy.unsaved)).not.toBeInTheDocument();
  });

  it("shows the server's publish problems in a list, and keeps them out of a long toast", async () => {
    const user = userEvent.setup();
    const problems = [TRIVIA_COPY.problems.correct(3)];
    setTriviaPublished.mockResolvedValue({ ok: false, error: problems[0] as string, problems });
    const draft = readyDraft({ questions: [readyQuestion(), readyQuestion(), readyQuestion({ correctOptionId: null })] });
    render(<TriviaBuilder initialDraft={draft} meta={DRAFT_META} />);

    await user.click(screen.getByRole("button", { name: copy.publish }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(problems[0] as string)).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(copy.problemsTitle);
    // Nothing was pending, so publishing didn't save first.
    expect(saveTrivia).not.toHaveBeenCalled();
    expect(setTriviaPublished).toHaveBeenCalledWith(draft.id, true);
  });

  it("saves pending changes before publishing, and stops when the save fails", async () => {
    const user = userEvent.setup();
    saveTrivia.mockResolvedValueOnce({ ok: false, error: TRIVIA_COPY.errors.slugTaken });
    render(<TriviaBuilder initialDraft={readyDraft()} meta={DRAFT_META} />);
    await user.type(screen.getByLabelText(copy.general.title), "!");

    await user.click(screen.getByRole("button", { name: copy.publish }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(TRIVIA_COPY.errors.slugTaken));
    expect(setTriviaPublished).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: copy.publish }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(copy.published));
    expect(refresh).toHaveBeenCalled();
  });

  it("unpublishes a published trivia and keeps a locked slug read-only", async () => {
    const user = userEvent.setup();
    const draft = readyDraft();
    render(<TriviaBuilder initialDraft={draft} meta={{ status: "published", isSlugLocked: true }} />);
    expect(screen.getByLabelText(copy.general.slug)).toBeDisabled();
    expect(screen.getByText(copy.general.slugLocked)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: copy.unpublish }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(copy.unpublished));
    expect(setTriviaPublished).toHaveBeenCalledWith(draft.id, false);
  });

  it("adds a question with four options, marks the correct one and reorders with the buttons", async () => {
    const user = userEvent.setup();
    const first = readyQuestion({ prompt: "Primera" });
    render(<TriviaBuilder initialDraft={readyDraft({ questions: [first] })} meta={DRAFT_META} />);
    await user.click(screen.getByRole("tab", { name: /Preguntas/ }));

    await user.click(screen.getByRole("button", { name: copy.questions.add }));
    expect(screen.getAllByRole("textbox", { name: /Texto de la opción/ })).toHaveLength(4);
    await user.type(screen.getByLabelText(copy.questions.prompt), "Segunda");
    await user.click(screen.getByRole("radio", { name: copy.questions.markCorrect(2) }));
    expect(screen.getByRole("radio", { name: copy.questions.markCorrect(2) })).toBeChecked();

    await user.click(screen.getByRole("button", { name: copy.questions.moveUp(2) }));
    await user.click(screen.getByRole("button", { name: copy.save }));
    await waitFor(() => expect(saveTrivia).toHaveBeenCalled());
    const saved = saveTrivia.mock.calls[0]?.[0] as TriviaDraft;
    expect(saved.questions.map((question) => question.prompt)).toEqual(["Segunda", "Primera"]);
    expect(saved.questions[0]?.correctOptionId).toBe(saved.questions[0]?.options[1]?.id);
  });
});
