// @vitest-environment node
import { seedTrivia, seedUser } from "@/features/play/test/seed";
import { readyDraft } from "@/features/trivia/test/fixtures";
import { createTestDb, type TestDb } from "@/test/db";

import { seedPlay } from "../test/seed";

import { getLeaderboard, listLeaderboardForAdmin, readResultsLeaderboard, RESULTS_LIMIT } from "./queries";

let db: TestDb;
let cleanup: () => void;
const requireAdmin = vi.fn();

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/features/admin/server/auth", () => ({ requireAdmin: () => requireAdmin() }));
vi.mock("next/cache", () => ({ cacheTag: () => undefined, cacheLife: () => undefined }));

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  for (const id of ["ana", "beto", "caro", "dani", "eva"]) await seedUser(db, id);
  requireAdmin.mockResolvedValue({ id: "admin" });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("getLeaderboard", () => {
  it("ranks by score, then less time, with shared ranks on a tie", async () => {
    const { id } = await seedTrivia(db);
    await seedPlay(db, { triviaId: id, userId: "ana", score: 900, totalMs: 5000 });
    await seedPlay(db, { triviaId: id, userId: "beto", score: 1200, totalMs: 9000 });
    await seedPlay(db, { triviaId: id, userId: "caro", score: 900, totalMs: 4000 });
    await seedPlay(db, { triviaId: id, userId: "dani", score: 900, totalMs: 4000 });
    const board = await getLeaderboard(id);
    expect(board.map(({ displayName, rank }) => [displayName, rank])).toEqual([
      ["beto", 1],
      ["caro", 2],
      ["dani", 2],
      ["ana", 4],
    ]);
    expect(Object.keys(board[0]!)).toEqual(["rank", "displayName", "score", "correctCount", "totalMs"]);
  });

  it("leaves out replays, unfinished, abandoned and hidden plays, and other trivias", async () => {
    const { id } = await seedTrivia(db);
    const other = await seedTrivia(db, readyDraft({ slug: "otra" }));
    await seedPlay(db, { triviaId: id, userId: "ana", score: 100 });
    await seedPlay(db, { triviaId: id, userId: "beto", score: 900, isRanked: false });
    await seedPlay(db, { triviaId: id, userId: "caro", score: 900, finishedAt: null });
    await seedPlay(db, { triviaId: id, userId: "dani", score: 900, abandoned: true });
    await seedPlay(db, { triviaId: id, userId: "eva", score: 900, hidden: true });
    await seedPlay(db, { triviaId: other.id, userId: "beto", score: 900 });
    expect((await getLeaderboard(id)).map((entry) => entry.displayName)).toEqual(["ana"]);
  });

  it("returns nothing for a draft trivia", async () => {
    const { id } = await seedTrivia(db, readyDraft(), "draft");
    await seedPlay(db, { triviaId: id, userId: "ana", score: 100 });
    await expect(getLeaderboard(id)).resolves.toEqual([]);
    await expect(readResultsLeaderboard(id, "ana")).resolves.toEqual({ entries: [], you: null });
  });

  it("stops at the limit", async () => {
    const { id } = await seedTrivia(db);
    for (const [index, userId] of ["ana", "beto", "caro"].entries()) await seedPlay(db, { triviaId: id, userId, score: index });
    await expect(getLeaderboard(id, 2)).resolves.toHaveLength(2);
  });
});

describe("readResultsLeaderboard", () => {
  it("marks the player's ranked entry", async () => {
    const { id } = await seedTrivia(db);
    await seedPlay(db, { triviaId: id, userId: "ana", score: 100 });
    await seedPlay(db, { triviaId: id, userId: "beto", score: 200 });
    await seedPlay(db, { triviaId: id, userId: "beto", score: 900, isRanked: false });
    const board = await readResultsLeaderboard(id, "ana");
    expect(board.you).toBeNull();
    expect(board.entries.map(({ displayName, isYou }) => [displayName, isYou])).toEqual([
      ["beto", false],
      ["ana", true],
    ]);
  });

  it("adds the player's entry when it falls below the top", async () => {
    const { id } = await seedTrivia(db);
    for (let index = 0; index < RESULTS_LIMIT; index += 1) {
      const userId = `p${index}`;
      await seedUser(db, userId);
      await seedPlay(db, { triviaId: id, userId, score: 1000 + index });
    }
    await seedPlay(db, { triviaId: id, userId: "ana", score: 1 });
    const board = await readResultsLeaderboard(id, "ana");
    expect(board.entries).toHaveLength(RESULTS_LIMIT);
    expect(board.entries.some((entry) => entry.isYou)).toBe(false);
    expect(board.you).toMatchObject({ displayName: "ana", rank: RESULTS_LIMIT + 1, isYou: true });
  });

  it("marks nothing for a player whose ranked play is hidden", async () => {
    const { id } = await seedTrivia(db);
    await seedPlay(db, { triviaId: id, userId: "ana", score: 100, hidden: true });
    await seedPlay(db, { triviaId: id, userId: "beto", score: 50 });
    const board = await readResultsLeaderboard(id, "ana");
    expect(board).toEqual({ entries: [expect.objectContaining({ displayName: "beto", isYou: false })], you: null });
  });
});

describe("listLeaderboardForAdmin", () => {
  it("lists ranked, finished plays with hidden ones, after checking the admin", async () => {
    const { id } = await seedTrivia(db);
    const ana = await seedPlay(db, { triviaId: id, userId: "ana", score: 100 });
    const beto = await seedPlay(db, { triviaId: id, userId: "beto", score: 200, hidden: true });
    await seedPlay(db, { triviaId: id, userId: "caro", score: 300, isRanked: false });
    await seedPlay(db, { triviaId: id, userId: "dani", score: 300, finishedAt: null });
    await seedPlay(db, { triviaId: id, userId: "eva", score: 300, abandoned: true });
    const rows = await listLeaderboardForAdmin(id);
    expect(requireAdmin).toHaveBeenCalled();
    expect(rows.map(({ playId, hidden, rank }) => ({ playId, hidden, rank }))).toEqual([
      { playId: beto, hidden: true, rank: null },
      { playId: ana, hidden: false, rank: 1 },
    ]);
  });

  it("refuses when the admin check fails", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(listLeaderboardForAdmin("x")).rejects.toThrow("NEXT_REDIRECT");
  });
});
