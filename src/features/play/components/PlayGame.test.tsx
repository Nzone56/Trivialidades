import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { PublicQuestion, PublicTrivia } from "@/features/trivia/server/queries";
import { DEFAULT_INTRO, DEFAULT_QUESTION_AUDIO, DEFAULT_SETTINGS, DEFAULT_THEME } from "@/features/trivia/types/customization";

import { PLAY_COPY } from "../copy";
import { createPreviewBackend, type PlayBackend } from "../lib/backend";

import { PlayGame } from "./PlayGame";

const audio = {
  unlock: vi.fn(),
  playClip: vi.fn(),
  pauseClip: vi.fn(),
  resumeClip: vi.fn(),
  stopClip: vi.fn(),
  preloadClip: vi.fn(),
  effect: vi.fn(),
  setMuted: vi.fn(),
};
vi.mock("../hooks/useGameAudio", () => ({ useGameAudio: () => ({ ...audio, isClipPlaying: false, muted: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const question = (id: string, prompt: string): PublicQuestion => ({
  id,
  prompt,
  imagePath: null,
  audioPath: `audio/00000000-0000-4000-8000-00000000000${id.at(-1)}.mp3`,
  audioDurationMs: 24_000,
  timerSeconds: null,
  points: null,
  audio: DEFAULT_QUESTION_AUDIO,
  options: [
    { id: `${id}-a`, label: `${prompt} A`, imagePath: null },
    { id: `${id}-b`, label: `${prompt} B`, imagePath: null },
  ],
});

const trivia: PublicTrivia = {
  id: "t",
  slug: "rock",
  title: "Rock de los 80",
  description: "",
  coverPath: null,
  theme: DEFAULT_THEME,
  intro: DEFAULT_INTRO,
  settings: { ...DEFAULT_SETTINGS, countdown: false },
  questions: [question("q1", "Primera"), question("q2", "Segunda")],
};
const key = new Map([
  ["q1", "q1-a"],
  ["q2", "q2-a"],
]);

function renderGame(backend: PlayBackend = createPreviewBackend(trivia, key)) {
  return render(<PlayGame trivia={trivia} backend={backend} playerName="Ana" isPreview={false} exit={{ href: "/trivias/rock", label: "Volver" }} />);
}

afterEach(() => vi.clearAllMocks());

describe("PlayGame", () => {
  it("plays a whole trivia: start, answer with reveal, time to results", async () => {
    const user = userEvent.setup();
    renderGame();
    expect(screen.getByRole("heading", { name: "Rock de los 80" })).toBeInTheDocument();
    expect(screen.getByText(PLAY_COPY.start.playingAs("Ana"))).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: PLAY_COPY.start.start }));
    expect(audio.unlock).toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: /Primera A/ }));
    expect(await screen.findByText(PLAY_COPY.reveal.correct)).toBeInTheDocument();
    expect(audio.effect).toHaveBeenCalledWith("correct");
    expect(audio.playClip).toHaveBeenCalledWith(trivia.questions[0]?.audioPath);
    expect(audio.preloadClip).toHaveBeenCalledWith(trivia.questions[1]?.audioPath);

    await user.click(screen.getByRole("button", { name: PLAY_COPY.reveal.next }));
    await user.click(await screen.findByRole("button", { name: /Segunda B/ }));
    expect(await screen.findByText(PLAY_COPY.reveal.wrong)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: PLAY_COPY.reveal.results }));

    expect(await screen.findByText(PLAY_COPY.results.correct(1, 2))).toBeInTheDocument();
    expect(screen.getByText(PLAY_COPY.results.answerWas("Segunda A"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver" })).toHaveAttribute("href", "/trivias/rock");
  });

  it("disables the options while the answer is sent", async () => {
    const user = userEvent.setup();
    const preview = createPreviewBackend(trivia, key);
    let release: () => void = () => undefined;
    const backend: PlayBackend = {
      ...preview,
      answer: (...args) => new Promise((resolve) => (release = () => resolve(preview.answer(...args)))),
    };
    renderGame(backend);
    await user.click(screen.getByRole("button", { name: PLAY_COPY.start.start }));
    await user.click(await screen.findByRole("button", { name: /Primera B/ }));
    expect(screen.getByRole("button", { name: /Primera A/ })).toBeDisabled();
    expect(screen.getByText(PLAY_COPY.question.sending)).toBeInTheDocument();
    release();
    expect(await screen.findByText(PLAY_COPY.reveal.wrong)).toBeInTheDocument();
  });

  it("shows the start error and lets the player try again", async () => {
    const user = userEvent.setup();
    const preview = createPreviewBackend(trivia, key);
    const start = vi.fn().mockResolvedValueOnce({ ok: false, error: PLAY_COPY.errors.notAvailable }).mockImplementation(preview.start);
    renderGame({ ...preview, start });
    await user.click(screen.getByRole("button", { name: PLAY_COPY.start.start }));
    expect(await screen.findByRole("alert")).toHaveTextContent(PLAY_COPY.errors.notAvailable);
    await user.click(screen.getByRole("button", { name: PLAY_COPY.start.start }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Primera A/ })).toBeEnabled());
  });
});
