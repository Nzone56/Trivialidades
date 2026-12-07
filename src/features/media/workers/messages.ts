export interface EncoderRequest {
  channels: Float32Array[];
  sampleRate: number;
  kbps: number;
}

export type EncoderResponse = { type: "progress"; progress: number } | { type: "done"; data: Uint8Array<ArrayBuffer> } | { type: "error" };
