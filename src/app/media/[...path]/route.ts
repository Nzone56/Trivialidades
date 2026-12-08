import { parseByteRange } from "@/features/media/lib/byteRange";
import { isMediaPath } from "@/features/media/lib/paths";
import { getObject } from "@/features/media/server/storage";

// A path is never reused (random UUID), so a stored file never changes: the browser and Vercel's CDN keep it a year,
// and the database is read about once per file.
const IMMUTABLE = "public, max-age=31536000, s-maxage=31536000, immutable";
// A partial response is kept by the browser only, never by a shared cache that might key it by URL alone.
const PARTIAL = "private, max-age=31536000, immutable";

/**
 * Serves stored images and audio clips by their random path. Public on purpose: the path is unguessable, including
 * for drafts (docs/plan.md §6). Supports single byte ranges because Safari requests audio in ranges.
 */
export async function GET(request: Request, { params }: RouteContext<"/media/[...path]">) {
  // One URL per file: a query string would give every request its own CDN cache key and a fresh database read.
  if (new URL(request.url).search) return new Response(null, { status: 404 });
  const path = (await params).path.join("/");
  if (!isMediaPath(path)) return new Response(null, { status: 404 });

  let object;
  try {
    object = await getObject(path);
  } catch {
    return new Response(null, { status: 503 });
  }
  if (!object) return new Response(null, { status: 404 });

  const headers = new Headers({
    "Content-Type": object.mime,
    "Cache-Control": IMMUTABLE,
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
    // Even if a file slipped past the content check, it can't run scripts in the app's origin. `next.config.ts` sends
    // the same policy (`MEDIA_CSP`) for `/media/*`, which wins over this one; this copy covers the handler on its own.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
  });

  const range = parseByteRange(request.headers.get("range"), object.bytes);
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${object.bytes}`);
    headers.set("Cache-Control", "no-store");
    return new Response(null, { status: 416, headers });
  }
  if (range) {
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${object.bytes}`);
    headers.set("Content-Length", String(range.end - range.start + 1));
    headers.set("Cache-Control", PARTIAL);
    return new Response(object.data.slice(range.start, range.end + 1), { status: 206, headers });
  }

  headers.set("Content-Length", String(object.bytes));
  return new Response(object.data, { status: 200, headers });
}
