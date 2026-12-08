export interface ByteRange {
  start: number;
  end: number;
}

/**
 * Reads a single `Range: bytes=…` header (Safari asks for audio in ranges). Returns null when the whole file should be
 * sent (no header, or a form we don't serve such as multiple ranges), or "unsatisfiable" for a range outside the file.
 */
export function parseByteRange(header: string | null, size: number): ByteRange | "unsatisfiable" | null {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;
  const [, rawStart = "", rawEnd = ""] = match;
  if (!rawStart && !rawEnd) return null;

  if (!rawStart) {
    // Suffix range: the last N bytes.
    const length = Number(rawEnd);
    if (length === 0 || size === 0) return "unsatisfiable";
    return { start: Math.max(0, size - length), end: size - 1 };
  }

  const start = Number(rawStart);
  const end = rawEnd ? Math.min(Number(rawEnd), size - 1) : size - 1;
  if (start >= size || end < start) return "unsatisfiable";
  return { start, end };
}
