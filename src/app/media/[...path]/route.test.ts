// @vitest-environment node
import type { StoredObject } from "@/features/media/server/storage";

import { GET } from "./route";

const getObject = vi.fn<(path: string) => Promise<StoredObject | null>>();
vi.mock("@/features/media/server/storage", () => ({ getObject: (path: string) => getObject(path) }));

const ID = "0b9c6b7e-7a43-4f7e-9d0e-2c1f5a8b9e10";
const DATA = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

function call(path: string[], headers: Record<string, string> = {}, search = "") {
  return GET(new Request(`http://localhost/media/${path.join("/")}${search}`, { headers }), { params: Promise.resolve({ path }) });
}

beforeEach(() => {
  getObject.mockResolvedValue({ data: DATA, mime: "audio/mpeg", bytes: DATA.byteLength });
});

afterEach(() => vi.clearAllMocks());

describe("GET /media/[...path]", () => {
  it("serves the whole file with its type and a year-long immutable cache", async () => {
    const response = await call(["audio", `${ID}.mp3`]);
    expect(response.status).toBe(200);
    expect(getObject).toHaveBeenCalledWith(`audio/${ID}.mp3`);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(response.headers.get("content-length")).toBe("10");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(response.headers.get("content-security-policy")).toContain("sandbox");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(DATA);
  });

  it("serves a single byte range as 206", async () => {
    const response = await call(["audio", `${ID}.mp3`], { range: "bytes=2-4" });
    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(response.headers.get("content-length")).toBe("3");
    expect(response.headers.get("cache-control")).toMatch(/^private,/);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([2, 3, 4]));
  });

  it("answers 416 for a range outside the file", async () => {
    const response = await call(["audio", `${ID}.mp3`], { range: "bytes=50-" });
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe("bytes */10");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("answers 404 for a malformed path without touching storage", async () => {
    for (const path of [
      ["..", "secret"],
      ["images", "x.webp"],
      ["audio", `${ID}.webp`],
    ]) {
      expect((await call(path)).status).toBe(404);
    }
    expect(getObject).not.toHaveBeenCalled();
  });

  it("answers 404 to a query string, so each file has one cacheable URL", async () => {
    expect((await call(["audio", `${ID}.mp3`], {}, "?v=1")).status).toBe(404);
    expect(getObject).not.toHaveBeenCalled();
  });

  it("answers 404 for a missing file and 503 when storage fails", async () => {
    getObject.mockResolvedValueOnce(null);
    expect((await call(["images", `${ID}.webp`])).status).toBe(404);
    getObject.mockRejectedValueOnce(new Error("down"));
    expect((await call(["images", `${ID}.webp`])).status).toBe(503);
  });
});
