import { useCallback, useEffect, useRef, useState } from "react";

import { createMp3Worker } from "../lib/audioBrowser";
import { CLIP_KBPS } from "../lib/audioClip";
import type { EncoderRequest, EncoderResponse } from "../workers/messages";

/**
 * Encodes samples to MP3 in a Web Worker, with progress (0–1). One worker per encode, terminated when it ends or the
 * component unmounts.
 */
export function useAudioEncoder() {
  const [progress, setProgress] = useState<number | null>(null);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const encode = useCallback((channels: Float32Array[], sampleRate: number): Promise<Uint8Array<ArrayBuffer>> => {
    workerRef.current?.terminate();
    setProgress(0);
    return new Promise((resolve, reject) => {
      let worker: Worker;
      try {
        worker = createMp3Worker();
      } catch (error) {
        setProgress(null);
        reject(error);
        return;
      }
      workerRef.current = worker;
      const finish = () => {
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        setProgress(null);
      };
      worker.onmessage = (event: MessageEvent<EncoderResponse>) => {
        const message = event.data;
        if (message.type === "progress") {
          setProgress(message.progress);
          return;
        }
        finish();
        if (message.type === "done") resolve(message.data);
        else reject(new Error("Encoding failed"));
      };
      worker.onerror = () => {
        finish();
        reject(new Error("Encoder crashed"));
      };
      const request: EncoderRequest = { channels, sampleRate, kbps: CLIP_KBPS };
      // The clip's buffers are copies (`sliceClip`), so they can be handed to the worker.
      worker.postMessage(
        request,
        channels.map((channel) => channel.buffer as ArrayBuffer)
      );
    });
  }, []);

  return { encode, progress, isEncoding: progress !== null };
}
