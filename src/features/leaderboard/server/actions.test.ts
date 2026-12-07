// @vitest-environment node
import { eq } from "drizzle-orm";

import { seedTrivia, seedUser } from "@/features/play/test/seed";
import { plays } from "@/shared/lib/db/schema";
import { createTestDb, type TestDb } from "@/test/db";

import { LEADERBOARD_COPY } from "../copy";
import { seedPlay } from "../test/seed";

import { setEntryHidden } from "./actions";

let db: TestDb;
let cleanup: () => void;
const getAdmin = vi.fn();
const updateTag = vi.fn();

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/features/admin/server/auth", () => ({ getAdmin: () => getAdmin() }));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));

const FAILURE = { ok: false, error: LEADERBOARD_COPY.admin.error };

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  await seedUser(db, "ana");
  getAdmin.mockResolvedValue({ id: "admin" });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function hiddenOf(playId: string) {
  const [row] = await db.select({ hidden: plays.hidden }).from(plays).where(eq(plays.id, playId));
  return row?.hidden;
}

describe("setEntryHidden", () => {
  it("hides and shows a ranked entry, refreshing its board", async () => {
    const { id } = await seedTrivia(db);
    const playId = await seedPlay(db, { triviaId: id, userId: "ana", score: 100 });
    await expect(setEntryHidden({ playId, hidden: true })).resolves.toEqual({ ok: true });
    expect(await hiddenOf(playId)).toBe(true);
    await expect(setEntryHidden({ playId, hidden: false })).resolves.toEqual({ ok: true });
    expect(await hiddenOf(playId)).toBe(false);
    expect(updateTag).toHaveBeenCalledWith(`leaderboard:${id}`);
  });

  it("refuses anyone but the admin", async () => {
    const { id } = await seedTrivia(db);
    const playId = await seedPlay(db, { triviaId: id, userId: "ana", score: 100 });
    getAdmin.mockResolvedValue(null);
    await expect(setEntryHidden({ playId, hidden: true })).resolves.toEqual(FAILURE);
    expect(await hiddenOf(playId)).toBe(false);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses malformed input, an unknown play and a replay", async () => {
    const { id } = await seedTrivia(db);
    const replay = await seedPlay(db, { triviaId: id, userId: "ana", score: 100, isRanked: false });
    await expect(setEntryHidden({ playId: "x", hidden: true })).resolves.toEqual(FAILURE);
    await expect(setEntryHidden({ playId: replay, hidden: "yes" })).resolves.toEqual(FAILURE);
    await expect(setEntryHidden({ playId: crypto.randomUUID(), hidden: true })).resolves.toEqual(FAILURE);
    await expect(setEntryHidden({ playId: replay, hidden: true })).resolves.toEqual(FAILURE);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
