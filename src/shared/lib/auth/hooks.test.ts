// @vitest-environment node
import { eq } from "drizzle-orm";

import { user } from "@/shared/lib/db/schema";
import { createTestDb, type TestDb } from "@/test/db";

import { allowAccountCreate, promoteLinkedGuest } from "./hooks";

let db: TestDb;
let cleanup: () => void;

vi.mock("../db/client", () => ({ getDb: () => db }));

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  await db.insert(user).values([
    { id: "admin", email: "admin@example.com", name: "Papá", role: "admin" },
    { id: "guest", email: "g@anonymous.invalid", name: "Ana", isAnonymous: true },
  ]);
});

afterEach(() => cleanup());

describe("allowAccountCreate", () => {
  it("refuses a Google account for the admin, so Google never opens the panel", async () => {
    await expect(allowAccountCreate({ userId: "admin", providerId: "google" })).resolves.toBe(false);
  });

  it("allows the admin's password account (the seed script)", async () => {
    await expect(allowAccountCreate({ userId: "admin", providerId: "credential" })).resolves.toBe(true);
  });

  it("allows Google for players and brand-new users", async () => {
    await expect(allowAccountCreate({ userId: "guest", providerId: "google" })).resolves.toBe(true);
    await expect(allowAccountCreate({ userId: "not-yet-read", providerId: "google" })).resolves.toBe(true);
  });
});

describe("promoteLinkedGuest", () => {
  const isAnonymous = async () => (await db.select({ value: user.isAnonymous }).from(user).where(eq(user.id, "guest")))[0]?.value;

  it("keeps the guest's user id and marks them as no longer anonymous once Google is linked", async () => {
    await promoteLinkedGuest({ userId: "guest", providerId: "google" });
    expect(await isAnonymous()).toBe(false);
  });

  it("ignores password accounts", async () => {
    await promoteLinkedGuest({ userId: "guest", providerId: "credential" });
    expect(await isAnonymous()).toBe(true);
  });
});
