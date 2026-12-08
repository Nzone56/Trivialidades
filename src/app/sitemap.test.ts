// @vitest-environment node
import sitemap from "./sitemap";

const getPublishedTrivias = vi.fn();

vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/features/trivia/server/queries", () => ({ getPublishedTrivias: () => getPublishedTrivias() }));

describe("sitemap", () => {
  it("lists the home and the published trivias, and nothing from the panel", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://trivias.example");
    const updatedAt = new Date("2026-12-01T00:00:00Z");
    getPublishedTrivias.mockResolvedValue([{ slug: "rock-80s", updatedAt }]);
    const entries = await sitemap();
    expect(entries.map((entry) => entry.url)).toEqual(["https://trivias.example/", "https://trivias.example/trivias/rock-80s"]);
    expect(entries[1]?.lastModified).toBe(updatedAt);
    expect(entries.some((entry) => entry.url.includes("/admin"))).toBe(false);
    vi.unstubAllEnvs();
  });
});
