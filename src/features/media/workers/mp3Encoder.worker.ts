/// <reference lib="webworker" />
import { encodeMp3 } from "../lib/encodeMp3";

import type { EncoderRequest, EncoderResponse } from "./messages";

// Thin wrapper: the encoding itself is `encodeMp3`, tested on its own. Runs off the main thread so the UI stays responsive.
const scope = self as unknown as DedicatedWorkerGlobalScope;
const reply = (message: EncoderResponse, transfer: Transferable[] = []) => scope.postMessage(message, transfer);

scope.onmessage = (event: MessageEvent<EncoderRequest>) => {
  try {
    const { channels, sampleRate, kbps } = event.data;
    const data = encodeMp3(channels, sampleRate, kbps, (progress) => reply({ type: "progress", progress }));
    reply({ type: "done", data }, [data.buffer]);
  } catch {
    reply({ type: "error" });
  }
};
