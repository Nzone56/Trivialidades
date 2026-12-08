import type { MediaMime } from "../types/upload";

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

const ASCII = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * The real type of a file from its first bytes. The browser's declared MIME type is untrusted, so the server
 * stores a file only when its content matches what was declared. Returns null for anything not allowed.
 */
export function sniffMime(bytes: Uint8Array): MediaMime | null {
  if (startsWith(bytes, ASCII("RIFF")) && startsWith(bytes, ASCII("WEBP"), 8)) return "image/webp";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, ASCII("ID3"))) return "audio/mpeg";
  // An MPEG audio frame: 11 sync bits set, and a layer that is not "reserved".
  const [first = 0, second = 0] = bytes;
  if (first === 0xff && (second & 0xe0) === 0xe0 && (second & 0x06) !== 0) return "audio/mpeg";
  return null;
}
