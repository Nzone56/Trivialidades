// @vitest-environment node
import { randomUUID } from "node:crypto";

import { media, mediaObjects, questionOptions, questions, trivias } from "@/shared/lib/db/schema";
import { createTestDb, type TestDb } from "@/test/db";

import { audioPath, imagePath } from "../test/fixtures";

import { deleteUnreferencedMedia, getReferencedMediaPaths, ORPHAN_MIN_AGE_MS, sweepOrphanMedia } from "./mediaRefs";

let db: TestDb;
let cleanup: () => void;
vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));

const { deleteObject } = vi.hoisted(() => ({ deleteObject: vi.fn() }));
vi.mock("@/features/media/server/storage", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/features/media/server/storage")>();
  deleteObject.mockImplementation(original.deleteObject);
  return { ...original, deleteObject: (path: string) => deleteObject(path) };
});

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function store(path: string, createdAt = new Date()) {
  await db.insert(mediaObjects).values({ path, data: Buffer.from([1]), mime: "image/webp", bytes: 1 });
  await db.insert(media).values({ id: randomUUID(), kind: path.startsWith("audio") ? "audio" : "image", path, bytes: 1, mime: "image/webp", createdAt });
}
const stored = async () => (await db.select({ path: media.path }).from(media)).map((row) => row.path).sort();

describe("getReferencedMediaPaths", () => {
  it("collects covers, question and option media, and paths inside the customization JSON", async () => {
    const paths = { cover: imagePath(), intro: imagePath(), music: audioPath(), questionImage: imagePath(), clip: audioPath(), option: imagePath(), extra: audioPath() };
    const triviaId = randomUUID();
    const questionId = randomUUID();
    await db.insert(trivias).values({
      id: triviaId,
      title: "x",
      slug: "x",
      coverPath: paths.cover,
      intro: { images: [paths.intro], music: { path: paths.music } },
    });
    await db.insert(trivias).values({ id: randomUUID(), title: "y", slug: "y" });
    await db.insert(questions).values({ id: questionId, triviaId, position: 0, imagePath: paths.questionImage, audioPath: paths.clip, audio: { sting: paths.extra } });
    await db.insert(questionOptions).values({ id: randomUUID(), questionId, position: 0, imagePath: paths.option });
    await db.insert(questionOptions).values({ id: randomUUID(), questionId, position: 1 });

    expect([...(await getReferencedMediaPaths())].sort()).toEqual(Object.values(paths).sort());
  });
});

describe("sweepOrphanMedia", () => {
  it("deletes only unreferenced files older than a day", async () => {
    const now = Date.now();
    const old = new Date(now - ORPHAN_MIN_AGE_MS - 1000);
    const orphan = imagePath();
    const recentOrphan = imagePath();
    const used = imagePath();
    await store(orphan, old);
    await store(recentOrphan, new Date(now));
    await store(used, old);
    await db.insert(trivias).values({ id: randomUUID(), title: "x", slug: "x", coverPath: used });

    expect(await sweepOrphanMedia(now)).toEqual([orphan]);
    expect(await stored()).toEqual([recentOrphan, used].sort());
    expect(await db.select().from(mediaObjects)).toHaveLength(2);
  });

  it("keeps the row of a file whose object can't be deleted, for the next sweep", async () => {
    const orphan = imagePath();
    await store(orphan, new Date(0));
    deleteObject.mockRejectedValueOnce(new Error("offline"));
    expect(await sweepOrphanMedia()).toEqual([]);
    expect(await stored()).toEqual([orphan]);
  });
});

describe("deleteUnreferencedMedia", () => {
  it("does nothing without candidates", async () => {
    expect(await deleteUnreferencedMedia([])).toEqual([]);
    expect(deleteObject).not.toHaveBeenCalled();
  });
});
