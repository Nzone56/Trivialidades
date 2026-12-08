// @vitest-environment node
import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { correctOptions, media, mediaObjects, questionOptions, questions, trivias } from "@/shared/lib/db/schema";
import { createTestDb, type TestDb } from "@/test/db";

import { TRIVIA_COPY } from "../copy";
import { audioPath, imagePath, readyDraft, readyQuestion } from "../test/fixtures";
import type { TriviaDraft } from "../types/trivia";

import { createTrivia, deleteTrivia, duplicateTrivia, saveTrivia, setTriviaPublished } from "./actions";
import { getPublishedTrivia, getTriviaForBuilder, listTriviasForAdmin, loadTriviaDraft, TRIVIAS_CACHE_TAG } from "./queries";

let db: TestDb;
let cleanup: () => void;
const getAdmin = vi.fn();
const requireAdmin = vi.fn();
const updateTag = vi.fn();
const redirect = vi.fn((path: string) => {
  throw new Error(`REDIRECT ${path}`);
});

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/features/admin/server/auth", () => ({ getAdmin: () => getAdmin(), requireAdmin: () => requireAdmin() }));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag), cacheTag: () => undefined, cacheLife: () => undefined }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));
// The real queries, wrapped so a test can run something between an action's first read and its transaction.
vi.mock("./queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./queries")>();
  return { ...actual, loadTriviaDraft: vi.fn(actual.loadTriviaDraft) };
});

const { errors } = TRIVIA_COPY;
const ADMIN = { id: "admin", name: "Papá", email: "admin@example.com" };

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  getAdmin.mockResolvedValue(ADMIN);
  requireAdmin.mockResolvedValue(ADMIN);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** An existing empty draft row, like `createTrivia` makes, then saved with `draft` (its media uploaded first). */
async function insertAndSave(draft: TriviaDraft = readyDraft()) {
  await storeDraftMedia(draft);
  await db.insert(trivias).values({ id: draft.id, title: "x", slug: `tmp-${draft.id}` });
  const result = await saveTrivia(draft);
  if (!result.ok) throw new Error(result.error);
  return draft;
}

async function storeMedia(path: string, createdAt = new Date()) {
  await db.insert(mediaObjects).values({ path, data: Buffer.from([1]), mime: "image/webp", bytes: 1 });
  await db.insert(media).values({ id: randomUUID(), kind: path.startsWith("audio") ? "audio" : "image", path, bytes: 1, mime: "image/webp", createdAt });
}

/** Uploads every media file the draft uses that isn't stored yet. */
async function storeDraftMedia(draft: TriviaDraft) {
  const paths = [
    draft.coverPath,
    ...draft.questions.flatMap((question) => [question.imagePath, question.audioPath, ...question.options.map((option) => option.imagePath)]),
  ];
  const stored = new Set((await db.select({ path: media.path }).from(media)).map((row) => row.path));
  for (const path of new Set(paths)) if (path && !stored.has(path)) await storeMedia(path);
}

/** Makes the next `loadTriviaDraft` run `meanwhile` after reading, like another tab acting between the check and the write. */
async function actInBetween(meanwhile: () => Promise<unknown>) {
  const { loadTriviaDraft: realLoad } = await vi.importActual<typeof import("./queries")>("./queries");
  vi.mocked(loadTriviaDraft).mockImplementationOnce(async (id) => {
    const result = await realLoad(id);
    await meanwhile();
    return result;
  });
}

const publishDirectly = (id: string) => db.update(trivias).set({ status: "published", publishedAt: new Date() }).where(eq(trivias.id, id));

const storedPaths = async () => (await db.select({ path: mediaObjects.path }).from(mediaObjects)).map((row) => row.path).sort();

describe("createTrivia", () => {
  it("creates an untitled draft with a unique slug and opens the builder", async () => {
    await expect(createTrivia()).rejects.toThrow(/REDIRECT \/admin\/trivias\//);
    await expect(createTrivia()).rejects.toThrow(/REDIRECT/);
    const rows = await db.select().from(trivias);
    expect(rows.map((row) => [row.title, row.status])).toEqual([
      [TRIVIA_COPY.untitled, "draft"],
      [TRIVIA_COPY.untitled, "draft"],
    ]);
    expect(rows.map((row) => row.slug).sort()).toEqual(["trivia-sin-titulo", "trivia-sin-titulo-2"]);
    expect(updateTag).toHaveBeenCalledWith(TRIVIAS_CACHE_TAG);
  });

  it("refuses a non-admin", async () => {
    getAdmin.mockResolvedValue(null);
    expect(await createTrivia()).toEqual({ ok: false, error: errors.unauthorized });
    expect(await db.select().from(trivias)).toEqual([]);
  });

  it("reports a database failure", async () => {
    await db.run("DROP TABLE play_answers");
    await db.run("DROP TABLE plays");
    await db.run("DROP TABLE correct_options");
    await db.run("DROP TABLE question_options");
    await db.run("DROP TABLE questions");
    await db.run("DROP TABLE trivias");
    expect(await createTrivia()).toEqual({ ok: false, error: errors.failed });
  });
});

describe("saveTrivia", () => {
  it("saves 3 questions of 4 options with their answer key, in order, as a draft", async () => {
    const draft = await insertAndSave();
    const loaded = await loadTriviaDraft(draft.id);
    expect(loaded?.draft).toEqual(draft);
    expect(loaded?.row.status).toBe("draft");
    expect(updateTag).toHaveBeenCalledWith(TRIVIAS_CACHE_TAG);

    const [listed] = await listTriviasForAdmin();
    expect(listed).toMatchObject({ id: draft.id, status: "draft", questionCount: 3, title: "Rock de los 80" });
  });

  it("persists a new order, edits, and removals, keeping question ids stable", async () => {
    const draft = await insertAndSave();
    const [a, b, c] = draft.questions as [TriviaDraft["questions"][number], TriviaDraft["questions"][number], TriviaDraft["questions"][number]];
    const edited: TriviaDraft = {
      ...draft,
      title: "Rock",
      questions: [{ ...c, prompt: "Nuevo", options: c.options.slice(0, 3) }, a],
    };
    if (!edited.questions[0]?.options.some((option) => option.id === edited.questions[0]?.correctOptionId)) {
      (edited.questions[0] as { correctOptionId: string | null }).correctOptionId = c.options[0]?.id ?? null;
    }
    expect(await saveTrivia(edited)).toEqual({ ok: true });

    const loaded = await loadTriviaDraft(draft.id);
    expect(loaded?.draft).toEqual(edited);
    expect(await db.select().from(questions).where(eq(questions.id, b.id))).toEqual([]);
    expect(await db.select().from(questionOptions).where(eq(questionOptions.questionId, b.id))).toEqual([]);
    expect(await db.select().from(correctOptions).where(eq(correctOptions.questionId, b.id))).toEqual([]);
  });

  it("removes every question when the draft has none", async () => {
    const draft = await insertAndSave();
    expect(await saveTrivia({ ...draft, questions: [] })).toEqual({ ok: true });
    expect(await db.select().from(questions)).toEqual([]);
    expect(await db.select().from(questionOptions)).toEqual([]);
  });

  it("refuses a non-admin and invalid input", async () => {
    const draft = await insertAndSave();
    getAdmin.mockResolvedValue(null);
    expect(await saveTrivia({ ...draft, title: "Hack" })).toEqual({ ok: false, error: errors.unauthorized });
    getAdmin.mockResolvedValue(ADMIN);
    expect(await saveTrivia({ ...draft, title: "" })).toEqual({ ok: false, error: errors.titleRequired });
    expect(await saveTrivia("nope")).toMatchObject({ ok: false });
    expect((await loadTriviaDraft(draft.id))?.draft.title).toBe("Rock de los 80");
  });

  it("reports an unknown trivia", async () => {
    expect(await saveTrivia(readyDraft())).toEqual({ ok: false, error: errors.notFound });
  });

  it("refuses a slug another trivia uses", async () => {
    await insertAndSave(readyDraft({ slug: "pop" }));
    const other = await insertAndSave(readyDraft({ slug: "rock" }));
    expect(await saveTrivia({ ...other, slug: "pop" })).toEqual({ ok: false, error: errors.slugTaken });
  });

  it("refuses ids that belong to another trivia or another question", async () => {
    const first = await insertAndSave();
    const second = await insertAndSave(readyDraft({ slug: "otra" }));
    const stolen = first.questions[0] as TriviaDraft["questions"][number];
    expect(await saveTrivia({ ...second, questions: [stolen] })).toEqual({ ok: false, error: errors.duplicateIds });

    const [q1, q2] = second.questions as [TriviaDraft["questions"][number], TriviaDraft["questions"][number]];
    const swapped = { ...q1, options: [...q1.options.slice(0, 3), q2.options[0] as (typeof q2.options)[number]] };
    expect(await saveTrivia({ ...second, questions: [swapped, { ...q2, options: q2.options.slice(1), correctOptionId: q2.options[1]?.id ?? null }] })).toEqual({
      ok: false,
      error: errors.duplicateIds,
    });
    expect((await loadTriviaDraft(second.id))?.draft).toEqual(second);
  });

  it("keeps the slug fixed after the first publish, even once unpublished", async () => {
    const draft = await insertAndSave();
    await setTriviaPublished(draft.id, true);
    await setTriviaPublished(draft.id, false);
    expect(await saveTrivia({ ...draft, slug: "nuevo" })).toEqual({ ok: false, error: errors.slugLocked });
    expect(await saveTrivia({ ...draft, title: "Nuevo nombre" })).toEqual({ ok: true });
  });

  it("refuses to save a published trivia into an unpublishable state, naming the problems", async () => {
    const draft = await insertAndSave();
    await setTriviaPublished(draft.id, true);
    const broken = { ...draft, questions: draft.questions.map((question, index) => (index === 1 ? { ...question, correctOptionId: null } : question)) };
    expect(await saveTrivia(broken)).toEqual({ ok: false, error: errors.publishedNeedsFix, problems: [TRIVIA_COPY.problems.correct(2)] });
  });

  it("deletes the media a save drops, but not media another trivia still uses", async () => {
    const shared = imagePath();
    const dropped = imagePath();
    const clip = audioPath();
    await Promise.all([shared, dropped, clip].map((path) => storeMedia(path)));
    const draft = await insertAndSave(readyDraft({ coverPath: shared, questions: [readyQuestion({ imagePath: dropped, audioPath: clip })] }));
    const copy = await duplicateTrivia(draft.id);
    expect(copy.ok).toBe(true);

    expect(await saveTrivia({ ...draft, coverPath: null, questions: [] })).toEqual({ ok: true });
    // `shared` and `clip`... the copy still uses all three; only paths nobody uses are deleted.
    expect(await storedPaths()).toEqual([shared, dropped, clip].sort());

    if (!copy.ok) throw new Error();
    await setTriviaPublished(copy.id, false);
    expect(await deleteTrivia(copy.id)).toEqual({ ok: true });
    expect(await storedPaths()).toEqual([]);
    expect(await db.select().from(media)).toEqual([]);
  });

  it("saves the customization and question overrides, and treats their media as in use", async () => {
    const background = imagePath();
    const music = audioPath();
    const tick = audioPath();
    const introImages = [imagePath(), imagePath(), imagePath()];
    await Promise.all([background, music, tick, ...introImages].map((path) => storeMedia(path)));
    const base = readyDraft();
    const [first, ...rest] = base.questions;
    if (!first) throw new Error();
    const draft = await insertAndSave({
      ...base,
      theme: { ...base.theme, preset: "custom", background: { kind: "image", imagePath: background, overlayColor: "#000000", overlayOpacity: 0.5 } },
      intro: {
        ...base.intro,
        enabled: true,
        title: "Bienvenidos",
        subtitle: "Diez canciones, un ganador",
        images: introImages,
        music: { path: music, durationMs: 20_000 },
      },
      settings: { ...base.settings, timerSeconds: 30, sounds: { ...base.settings.sounds, tick: { enabled: true, volume: 0.5, source: { kind: "upload", path: tick } } } },
      questions: [{ ...first, timerSeconds: 10, points: 500, audio: { autoplay: false, allowReplay: false, optionsDelaySeconds: 5 } }, ...rest],
    });
    expect((await loadTriviaDraft(draft.id))?.draft).toEqual(draft);

    // Dropping them from the customization deletes them like any other media.
    expect(await saveTrivia({ ...draft, theme: base.theme, intro: base.intro, settings: base.settings })).toEqual({ ok: true });
    expect(await storedPaths()).not.toEqual(expect.arrayContaining([background]));
    expect((await storedPaths()).some((path) => [music, tick].includes(path))).toBe(false);
  });

  it("refuses invalid customization on the server, e.g. a 200 s timer", async () => {
    const draft = await insertAndSave();
    expect(await saveTrivia({ ...draft, settings: { ...draft.settings, timerSeconds: 200 } })).toEqual({ ok: false, error: errors.timerRange });
    const [first, ...rest] = draft.questions;
    if (!first) throw new Error();
    expect(await saveTrivia({ ...draft, questions: [{ ...first, timerSeconds: 200 }, ...rest] })).toEqual({ ok: false, error: errors.timerRange });
    expect(await saveTrivia({ ...draft, theme: { ...draft.theme, colors: { ...draft.theme.colors, accent: "red" } } })).toEqual({ ok: false, error: errors.badColor });
    expect((await loadTriviaDraft(draft.id))?.draft).toEqual(draft);
  });

  it("refuses customization media that isn't stored", async () => {
    const draft = await insertAndSave();
    const missing = imagePath();
    const theme = { ...draft.theme, background: { kind: "image" as const, imagePath: missing, overlayColor: "#000000", overlayOpacity: 0.3 } };
    expect(await saveTrivia({ ...draft, theme })).toEqual({ ok: false, error: errors.badMedia });
  });

  it("refuses media that isn't stored (deleted by another tab or the orphan sweep)", async () => {
    const draft = await insertAndSave();
    const missing = imagePath();
    expect(await saveTrivia({ ...draft, coverPath: missing })).toEqual({ ok: false, error: errors.badMedia });
    const [first, ...rest] = draft.questions;
    if (!first) throw new Error();
    expect(await saveTrivia({ ...draft, questions: [{ ...first, audioPath: audioPath() }, ...rest] })).toEqual({ ok: false, error: errors.badMedia });
    expect((await loadTriviaDraft(draft.id))?.draft).toEqual(draft);

    await storeMedia(missing);
    expect(await saveTrivia({ ...draft, coverPath: missing })).toEqual({ ok: true });
  });

  it("re-checks the publish rules in its transaction, in case another tab published meanwhile", async () => {
    const draft = await insertAndSave();
    const [first, ...rest] = draft.questions;
    if (!first) throw new Error();
    const broken = { ...draft, questions: [{ ...first, correctOptionId: null }, ...rest] };
    await actInBetween(() => publishDirectly(draft.id));
    expect(await saveTrivia(broken)).toEqual({ ok: false, error: errors.publishedNeedsFix, problems: [TRIVIA_COPY.problems.correct(1)] });
    expect((await loadTriviaDraft(draft.id))?.draft).toEqual(draft);
  });

  it("refuses when the trivia is deleted between the check and the write", async () => {
    const draft = await insertAndSave();
    await actInBetween(() => deleteTrivia(draft.id));
    expect(await saveTrivia({ ...draft, title: "Otra" })).toEqual({ ok: false, error: errors.notFound });
  });

  it("reports a database failure", async () => {
    const draft = await insertAndSave();
    await db.run("DROP TABLE correct_options");
    expect(await saveTrivia(draft)).toEqual({ ok: false, error: errors.saveFailed });
  });
});

describe("setTriviaPublished", () => {
  it("refuses to publish with a question missing its correct option, naming it", async () => {
    const draft = readyDraft();
    draft.questions[2] = readyQuestion({ correctOptionId: null });
    await insertAndSave(draft);
    const message = TRIVIA_COPY.problems.correct(3);
    expect(await setTriviaPublished(draft.id, true)).toEqual({ ok: false, error: message, problems: [message] });
    expect((await loadTriviaDraft(draft.id))?.row.status).toBe("draft");
  });

  it("publishes, records the first publish, and unpublishes", async () => {
    const draft = await insertAndSave();
    expect(await setTriviaPublished(draft.id, true)).toEqual({ ok: true });
    const published = await loadTriviaDraft(draft.id);
    expect(published?.row.status).toBe("published");
    const firstPublish = published?.row.publishedAt;
    expect(firstPublish).toBeInstanceOf(Date);

    expect(await setTriviaPublished(draft.id, false)).toEqual({ ok: true });
    await setTriviaPublished(draft.id, true);
    expect((await loadTriviaDraft(draft.id))?.row.publishedAt).toEqual(firstPublish);
    expect(updateTag).toHaveBeenCalledWith(TRIVIAS_CACHE_TAG);
  });

  it("refuses a non-admin, a malformed id and an unknown trivia", async () => {
    const draft = await insertAndSave();
    getAdmin.mockResolvedValue(null);
    expect(await setTriviaPublished(draft.id, true)).toEqual({ ok: false, error: errors.unauthorized });
    getAdmin.mockResolvedValue(ADMIN);
    expect(await setTriviaPublished("../x", true)).toEqual({ ok: false, error: errors.notFound });
    expect(await setTriviaPublished(randomUUID(), true)).toEqual({ ok: false, error: errors.notFound });
  });

  it('refuses anything but a boolean, so a stray "false" never publishes', async () => {
    const draft = await insertAndSave();
    expect(await setTriviaPublished(draft.id, "false")).toEqual({ ok: false, error: errors.invalid });
    expect(await setTriviaPublished(draft.id, 1)).toEqual({ ok: false, error: errors.invalid });
    expect((await loadTriviaDraft(draft.id))?.row.status).toBe("draft");
  });

  it("reports a database failure", async () => {
    const draft = await insertAndSave();
    await db.run("DROP TABLE correct_options");
    expect(await setTriviaPublished(draft.id, true)).toEqual({ ok: false, error: errors.failed });
  });
});

describe("duplicateTrivia", () => {
  it("creates a draft copy with all questions, options and the answer key", async () => {
    const draft = await insertAndSave(readyDraft({ coverPath: imagePath() }));
    await db
      .update(trivias)
      .set({ theme: { preset: "vinilo" } })
      .where(eq(trivias.id, draft.id));
    await setTriviaPublished(draft.id, true);

    const result = await duplicateTrivia(draft.id);
    if (!result.ok) throw new Error(result.error);
    const copy = await loadTriviaDraft(result.id);
    expect(copy?.row).toMatchObject({ status: "draft", publishedAt: null, title: "Rock de los 80 (copia)", slug: "rock-de-los-80-copia", theme: { preset: "vinilo" } });

    const strip = (d: TriviaDraft) =>
      d.questions.map((question) => ({
        ...question,
        id: undefined,
        options: question.options.map((option) => ({ ...option, id: undefined })),
        correctIndex: question.options.findIndex((option) => option.id === question.correctOptionId),
        correctOptionId: undefined,
      }));
    expect(strip(copy?.draft as TriviaDraft)).toEqual(strip(draft));
    expect(copy?.draft.coverPath).toBe(draft.coverPath);
    expect(new Set(copy?.draft.questions.map((question) => question.id))).not.toContain(draft.questions[0]?.id);

    const again = await duplicateTrivia(draft.id);
    expect(again.ok && (await loadTriviaDraft(again.id))?.row.slug).toBe("rock-de-los-80-copia-2");
  });

  it("copies an empty trivia", async () => {
    const draft = await insertAndSave(readyDraft({ questions: [] }));
    expect((await duplicateTrivia(draft.id)).ok).toBe(true);
  });

  it("refuses a non-admin, a malformed id and an unknown trivia, and reports failures", async () => {
    const draft = await insertAndSave();
    getAdmin.mockResolvedValue(null);
    expect(await duplicateTrivia(draft.id)).toEqual({ ok: false, error: errors.unauthorized });
    getAdmin.mockResolvedValue(ADMIN);
    expect(await duplicateTrivia(42)).toEqual({ ok: false, error: errors.notFound });
    expect(await duplicateTrivia(randomUUID())).toEqual({ ok: false, error: errors.notFound });
    await db.run("DROP TABLE correct_options");
    expect(await duplicateTrivia(draft.id)).toEqual({ ok: false, error: errors.failed });
  });
});

describe("deleteTrivia", () => {
  it("deletes a draft with its questions and media", async () => {
    const cover = imagePath();
    const clip = audioPath();
    await storeMedia(cover);
    await storeMedia(clip);
    const draft = await insertAndSave(readyDraft({ coverPath: cover, questions: [readyQuestion({ audioPath: clip })] }));

    expect(await deleteTrivia(draft.id)).toEqual({ ok: true });
    expect(await db.select().from(trivias)).toEqual([]);
    expect(await db.select().from(questions)).toEqual([]);
    expect(await db.select().from(questionOptions)).toEqual([]);
    expect(await db.select().from(correctOptions)).toEqual([]);
    expect(await storedPaths()).toEqual([]);
  });

  it("refuses to delete a published trivia", async () => {
    const draft = await insertAndSave();
    await setTriviaPublished(draft.id, true);
    expect(await deleteTrivia(draft.id)).toEqual({ ok: false, error: errors.onlyDrafts });
    expect(await db.select().from(trivias)).toHaveLength(1);
  });

  it("deletes nothing when another tab publishes it between the check and the delete", async () => {
    const draft = await insertAndSave();
    await actInBetween(() => publishDirectly(draft.id));
    expect(await deleteTrivia(draft.id)).toEqual({ ok: false, error: errors.onlyDrafts });
    expect((await loadTriviaDraft(draft.id))?.draft).toEqual(draft);
  });

  it("refuses a non-admin, a malformed id and an unknown trivia, and reports failures", async () => {
    const draft = await insertAndSave();
    getAdmin.mockResolvedValue(null);
    expect(await deleteTrivia(draft.id)).toEqual({ ok: false, error: errors.unauthorized });
    getAdmin.mockResolvedValue(ADMIN);
    expect(await deleteTrivia("x")).toEqual({ ok: false, error: errors.notFound });
    expect(await deleteTrivia(randomUUID())).toEqual({ ok: false, error: errors.notFound });
    await db.run("DROP TABLE correct_options");
    expect(await deleteTrivia(draft.id)).toEqual({ ok: false, error: errors.failed });
  });
});

describe("queries", () => {
  it("never return drafts publicly, and never the answer key", async () => {
    const draft = await insertAndSave();
    expect(await getPublishedTrivia(draft.slug)).toBeNull();

    await setTriviaPublished(draft.id, true);
    const published = await getPublishedTrivia(draft.slug);
    expect(published?.questions).toHaveLength(3);
    expect(published?.questions.map((question) => question.id)).toEqual(draft.questions.map((question) => question.id));
    // No field of the public shape carries the correct option.
    // ("correct" also names a theme color and a sound, so look for answer-key fields, not the word.)
    expect(JSON.stringify(published)).not.toMatch(/"correctOption|"isCorrect|"answerKey/i);
    expect(Object.keys(published?.questions[0] ?? {}).sort()).toEqual([
      "audio",
      "audioDurationMs",
      "audioPath",
      "id",
      "imagePath",
      "options",
      "points",
      "prompt",
      "timerSeconds",
    ]);
    expect(Object.keys(published?.questions[0]?.options[0] ?? {}).sort()).toEqual(["id", "imagePath", "label"]);
    expect(await getPublishedTrivia("no-existe")).toBeNull();
  });

  it("return a published trivia without questions", async () => {
    const draft = await insertAndSave(readyDraft({ questions: [] }));
    await db.update(trivias).set({ status: "published" }).where(eq(trivias.id, draft.id));
    expect((await getPublishedTrivia(draft.slug))?.questions).toEqual([]);
  });

  it("give the builder the draft and its meta, after resolving the admin", async () => {
    const draft = await insertAndSave();
    expect(await getTriviaForBuilder(draft.id)).toEqual({ draft, meta: { status: "draft", isSlugLocked: false } });
    expect(requireAdmin).toHaveBeenCalled();
    expect(await getTriviaForBuilder(randomUUID())).toBeNull();
  });

  it("list every trivia for the admin, newest edit first, with question counts", async () => {
    const older = await insertAndSave(readyDraft({ slug: "a", questions: [] }));
    await db
      .update(trivias)
      .set({ updatedAt: new Date(1000) })
      .where(eq(trivias.id, older.id));
    const newer = await insertAndSave(readyDraft({ slug: "b" }));
    const list = await listTriviasForAdmin();
    expect(list.map((item) => [item.id, item.questionCount])).toEqual([
      [newer.id, 3],
      [older.id, 0],
    ]);
  });

  it("stop at the admin check", async () => {
    requireAdmin.mockRejectedValue(new Error("REDIRECT"));
    await expect(listTriviasForAdmin()).rejects.toThrow("REDIRECT");
    await expect(getTriviaForBuilder(randomUUID())).rejects.toThrow("REDIRECT");
  });
});
