// @vitest-environment node
import { media, mediaObjects } from "@/shared/lib/db/schema";
import { resetServerEnvForTests } from "@/shared/lib/env";
import { createTestDb, TEST_ENV, type TestDb } from "@/test/db";

import { MEDIA_COPY } from "../copy";

import { deleteMedia, uploadMedia } from "./actions";
import { MEDIA_CACHE_TAG } from "./queries";
import { getObject } from "./storage";

let db: TestDb;
let cleanup: () => void;
const getAdmin = vi.fn();
const updateTag = vi.fn();

vi.mock("@/shared/lib/db/client", () => ({ getDb: () => db }));
vi.mock("@/features/admin/server/auth", () => ({ getAdmin: () => getAdmin() }));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));

const ADMIN = { id: "admin", name: "Papá", email: "admin@example.com" };
const { errors } = MEDIA_COPY;

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));
const WEBP = new Uint8Array([...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"), 1, 2, 3, 4]);
const MP3 = new Uint8Array([...ascii("ID3"), 4, 0, 0, 0, 0, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);

function form(fields: Record<string, string | File>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}
const image = (bytes: Uint8Array<ArrayBuffer> = WEBP, type = "image/webp") => form({ kind: "image", file: new File([bytes], "a.webp", { type }) });
const audio = (durationMs = "24000") => form({ kind: "audio", file: new File([MP3], "a.mp3", { type: "audio/mpeg" }), durationMs });

beforeEach(async () => {
  ({ db, cleanup } = await createTestDb());
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
  resetServerEnvForTests();
  getAdmin.mockResolvedValue(ADMIN);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  resetServerEnvForTests();
  vi.clearAllMocks();
});

describe("uploadMedia", () => {
  it("stores an image under a random path, with its row, and refreshes the media tag", async () => {
    const result = await uploadMedia(image());
    if (!result.ok) throw new Error(result.error);
    expect(result.media).toMatchObject({ kind: "image", mime: "image/webp", bytes: WEBP.byteLength, durationMs: null });
    expect(result.media.path).toMatch(/^images\/[0-9a-f-]{36}\.webp$/);
    expect(result.media.url).toBe(`/media/${result.media.path}`);

    expect(await db.select().from(media)).toMatchObject([{ id: result.media.id, path: result.media.path, bytes: WEBP.byteLength }]);
    expect(await getObject(result.media.path)).toEqual({ data: WEBP, mime: "image/webp", bytes: WEBP.byteLength });
    expect(updateTag).toHaveBeenCalledWith(MEDIA_CACHE_TAG);
  });

  it("stores an audio clip with its duration", async () => {
    const result = await uploadMedia(audio());
    expect(result).toMatchObject({
      ok: true,
      media: { kind: "audio", mime: "audio/mpeg", durationMs: 24000, path: expect.stringMatching(/^audio\/[0-9a-f-]{36}\.mp3$/) },
    });
  });

  it("gives every upload its own path", async () => {
    const first = await uploadMedia(image());
    const second = await uploadMedia(image());
    expect(first.ok && second.ok && first.media.path !== second.media.path).toBe(true);
  });

  it("refuses a signed-out or non-admin caller before reading anything", async () => {
    getAdmin.mockResolvedValue(null);
    expect(await uploadMedia(image())).toEqual({ ok: false, error: errors.unauthorized });
    expect(await db.select().from(mediaObjects)).toEqual([]);
  });

  it.each([
    ["an image over 3 MB", () => image(new Uint8Array(3 * 1024 * 1024 + 1)), errors.imageTooLarge],
    ["a 6 MB image", () => image(new Uint8Array(6 * 1024 * 1024)), errors.imageTooLarge],
    ["a type that is not allowed", () => image(WEBP, "image/svg+xml"), errors.imageType],
    ["a clip shorter than 5 s", () => audio("3000"), errors.audioDuration],
    ["a missing file", () => form({ kind: "image" }), errors.imageType],
  ])("refuses %s server-side", async (_, build, error) => {
    expect(await uploadMedia(build())).toEqual({ ok: false, error });
    expect(await db.select().from(media)).toEqual([]);
  });

  it("refuses a file whose content doesn't match its declared type", async () => {
    expect(await uploadMedia(image(JPEG, "image/webp"))).toEqual({ ok: false, error: errors.contentMismatch });
    expect(await uploadMedia(image(new TextEncoder().encode("<svg onload=alert(1)>"), "image/png"))).toEqual({ ok: false, error: errors.contentMismatch });
    expect(await db.select().from(mediaObjects)).toEqual([]);
  });

  it("refuses uploads past 80% of the budget, with a clear message", async () => {
    vi.stubEnv("MEDIA_STORAGE_BUDGET_BYTES", String(WEBP.byteLength * 2));
    resetServerEnvForTests();
    // 1 file = 50% of the budget; a second would reach 100% > 80%.
    expect((await uploadMedia(image())).ok).toBe(true);
    expect(await uploadMedia(image())).toEqual({ ok: false, error: errors.quotaExceeded });
    expect(await db.select().from(media)).toHaveLength(1);
  });

  it("removes the stored object when its row can't be written", async () => {
    await db.run("DROP TABLE media");
    expect(await uploadMedia(image())).toEqual({ ok: false, error: errors.uploadFailed });
    expect(await db.select().from(mediaObjects)).toEqual([]);
  });
});

describe("deleteMedia", () => {
  it("removes both the object and the row", async () => {
    const uploaded = await uploadMedia(image());
    if (!uploaded.ok) throw new Error(uploaded.error);
    updateTag.mockClear();

    expect(await deleteMedia(uploaded.media.id)).toEqual({ ok: true });
    expect(await db.select().from(media)).toEqual([]);
    expect(await getObject(uploaded.media.path)).toBeNull();
    expect(updateTag).toHaveBeenCalledWith(MEDIA_CACHE_TAG);
  });

  it("refuses a non-admin and keeps the file", async () => {
    const uploaded = await uploadMedia(image());
    if (!uploaded.ok) throw new Error(uploaded.error);
    getAdmin.mockResolvedValue(null);
    expect(await deleteMedia(uploaded.media.id)).toEqual({ ok: false, error: errors.unauthorized });
    expect(await db.select().from(media)).toHaveLength(1);
  });

  it("reports an unknown or malformed id as not found", async () => {
    expect(await deleteMedia("0b9c6b7e-7a43-4f7e-9d0e-2c1f5a8b9e10")).toEqual({ ok: false, error: errors.notFound });
    expect(await deleteMedia("../etc/passwd")).toEqual({ ok: false, error: errors.notFound });
  });

  it("keeps the row when the object can't be deleted, so the delete can be retried", async () => {
    const uploaded = await uploadMedia(image());
    if (!uploaded.ok) throw new Error(uploaded.error);
    await db.run("DROP TABLE media_objects");
    expect(await deleteMedia(uploaded.media.id)).toEqual({ ok: false, error: errors.deleteFailed });
    expect(await db.select().from(media)).toHaveLength(1);
  });
});
