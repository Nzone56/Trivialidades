import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import sharp from "sharp";

import { getObject } from "@/features/media/server/storage";
import { TRIVIA_COPY } from "@/features/trivia/copy";
import { getPublishedTrivia } from "@/features/trivia/server/queries";
import { SLUG_PATTERN } from "@/features/trivia/types/trivia";

export const alt = TRIVIA_COPY.public.ogAlt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Brand palette in sRGB (the renderer doesn't read the app's oklch tokens).
const INK = "#0e0f07";
const PAPER = "#f4f2e6";
const PAPER_DIM = "#b5b3a6";
const ACCENT = "#d7f542";

/**
 * The cover as a JPEG data URI at the card's size: covers are WebP, which the image renderer can't draw. Media paths are
 * immutable (a new upload gets a new path), so it caches for good.
 */
async function coverDataUri(path: string): Promise<string | null> {
  "use cache";
  cacheLife("max");
  const object = await getObject(path);
  if (!object) return null;
  try {
    const jpeg = await sharp(object.data).resize(size.width, size.height, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

/** The link preview of a trivia (WhatsApp, Instagram…): its cover with its name over it. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const trivia = SLUG_PATTERN.test(slug) ? await getPublishedTrivia(slug) : null;
  // Unknown slugs and drafts get no image: nothing to render, and nothing to spend CPU on.
  if (!trivia) return new Response(null, { status: 404 });
  const cover = trivia.coverPath ? await coverDataUri(trivia.coverPath) : null;
  const title = trivia.title;

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: INK, color: PAPER }}>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by `ImageResponse`, not a page.
        <img
          src={cover}
          alt=""
          width={size.width}
          height={size.height}
          style={{ position: "absolute", top: 0, left: 0, width: size.width, height: size.height, objectFit: "cover" }}
        />
      )}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: size.width,
          height: size.height,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          gap: 20,
          padding: 64,
          backgroundImage: `linear-gradient(to bottom, rgba(14,15,7,0.1) 0%, rgba(14,15,7,0.55) 45%, ${INK} 100%)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, color: PAPER_DIM, textTransform: "uppercase", letterSpacing: 4 }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: ACCENT }} />
          {TRIVIA_COPY.public.eyebrow}
        </div>
        <div style={{ display: "flex", fontSize: title.length > 40 ? 64 : 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: ACCENT }}>{TRIVIA_COPY.public.home}</div>
      </div>
    </div>,
    size
  );
}
