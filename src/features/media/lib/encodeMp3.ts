import { Mp3Encoder } from "@breezystack/lamejs";

/** Samples per MPEG-1 Layer III frame: the encoder is fed in these blocks. */
const FRAME = 1152;
/** Report progress about every this many frames, so the UI isn't flooded with messages. */
const PROGRESS_EVERY = 100;

/** Float samples (-1..1) to 16-bit PCM, clipping out-of-range values. */
export function floatTo16Bit(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let index = 0; index < samples.length; index++) {
    const value = Math.max(-1, Math.min(1, samples[index] ?? 0));
    out[index] = value < 0 ? value * 0x8000 : value * 0x7fff;
  }
  return out;
}

/**
 * Encodes mono or stereo samples to an MP3 (CBR `kbps`). Runs in a Web Worker in the builder; pure, so tests run it
 * directly. `onProgress` gets 0–1.
 */
export function encodeMp3(channels: readonly Float32Array[], sampleRate: number, kbps: number, onProgress?: (progress: number) => void): Uint8Array<ArrayBuffer> {
  const [left, right] = channels.slice(0, 2).map(floatTo16Bit);
  if (!left) throw new Error("No audio to encode");
  const encoder = new Mp3Encoder(right ? 2 : 1, sampleRate, kbps);
  const parts: Uint8Array[] = [];
  let frames = 0;

  for (let offset = 0; offset < left.length; offset += FRAME) {
    const chunk = right
      ? encoder.encodeBuffer(left.subarray(offset, offset + FRAME), right.subarray(offset, offset + FRAME))
      : encoder.encodeBuffer(left.subarray(offset, offset + FRAME));
    if (chunk.length > 0) parts.push(chunk);
    if (++frames % PROGRESS_EVERY === 0) onProgress?.(Math.min(1, offset / left.length));
  }
  const tail = encoder.flush();
  if (tail.length > 0) parts.push(tail);
  onProgress?.(1);

  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let position = 0;
  for (const part of parts) {
    out.set(part, position);
    position += part.length;
  }
  return out;
}
