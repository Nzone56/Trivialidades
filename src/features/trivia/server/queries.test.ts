// @vitest-environment node
import { eq } from "drizzle-orm";

import { seedTrivia } from "@/features/play/test/seed";
import { trivias } from "@/shared/lib/db/schema";
import { createTestDb, type TestDb } from "@/test/db";

import { readyDraft } from "../test/fixtures";

import { getPublishedTrivia, getPublishedTrivias } from "./queries";

let db: TestDb;
let cleanup: () => void;

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/features/admin/server/auth", () => ({ requireAdmin: vi.fn() }));
vi.mock("next/cache", () => ({ cacheTag: () => undefined, cacheLife: () => undefined }));

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
});

afterEach(() => cleanup());

describe("getPublishedTrivias", () => {
  it("lists published trivias only, newest first, with their question count", async () => {
    const older = await seedTrivia(db, readyDraft({ slug: "vieja" }));
    const newer = await seedTrivia(db, readyDraft({ slug: "nueva" }));
    await seedTrivia(db, readyDraft({ slug: "borrador" }), "draft");
    await db
      .update(trivias)
      .set({ publishedAt: new Date(1000) })
      .where(eq(trivias.id, older.id));
    await db
      .update(trivias)
      .set({ publishedAt: new Date(2000) })
      .where(eq(trivias.id, newer.id));

    const cards = await getPublishedTrivias();
    expect(cards.map((card) => card.slug)).toEqual(["nueva", "vieja"]);
    expect(cards[0]).toMatchObject({ id: newer.id, title: newer.title, questionCount: newer.questions.length });
    expect(JSON.stringify(cards)).not.toMatch(/correct|theme|settings/);
  });

  it("returns an empty list when nothing is published", async () => {
    await seedTrivia(db, readyDraft(), "draft");
    await expect(getPublishedTrivias()).resolves.toEqual([]);
  });
});

describe("getPublishedTrivia", () => {
  it("finds a published trivia by slug and never a draft", async () => {
    const published = await seedTrivia(db, readyDraft({ slug: "publicada" }));
    await seedTrivia(db, readyDraft({ slug: "borrador" }), "draft");
    await expect(getPublishedTrivia("publicada")).resolves.toMatchObject({ id: published.id });
    await expect(getPublishedTrivia("borrador")).resolves.toBeNull();
    expect(JSON.stringify(await getPublishedTrivia("publicada"))).not.toContain("correctOptionId");
  });
});
