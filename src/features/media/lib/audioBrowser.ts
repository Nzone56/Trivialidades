/**
 * The browser APIs the clip picker needs, behind small functions so tests can stub them with `vi.mock`.
 * jsdom has no AudioContext, Worker or decoder.
 */

/** Decoding resamples to the context's rate; 44.1 kHz is a rate the MP3 encoder supports everywhere. */
export const CLIP_SAMPLE_RATE = 44_100;

let shared: AudioContext | undefined;

/** One AudioContext for decoding and previews, created on first use (after a user gesture). */
export function getAudioContext(): AudioContext {
  if (!shared || shared.state === "closed") {
    try {
      shared = new AudioContext({ sampleRate: CLIP_SAMPLE_RATE });
    } catch {
      // Older Safari refuses a custom rate; the clip is then encoded at the device rate (44.1 or 48 kHz).
      shared = new AudioContext();
    }
  }
  return shared;
}

export interface DecodedSong {
  channels: Float32Array[];
  sampleRate: number;
  duration: number;
  buffer: AudioBuffer;
}

/** Decodes any format the browser can (MP3, M4A/AAC, WAV, OGG, FLAC…). Rejects when it can't. */
export async function decodeSong(file: File): Promise<DecodedSong> {
  const buffer = await getAudioContext().decodeAudioData(await file.arrayBuffer());
  const channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, index) => buffer.getChannelData(index));
  return { channels, sampleRate: buffer.sampleRate, duration: buffer.duration, buffer };
}

/** The MP3 encoder, in a Web Worker so encoding never freezes the page. */
export function createMp3Worker(): Worker {
  return new Worker(new URL("../workers/mp3Encoder.worker.ts", import.meta.url), { type: "module" });
}
