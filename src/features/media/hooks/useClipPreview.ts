import { useCallback, useEffect, useRef, useState } from "react";

import { getAudioContext } from "../lib/audioBrowser";
import { CLIP_FADE_SECONDS, type ClipRange } from "../lib/audioClip";

/** Plays exactly the selected range of a decoded song (with the same fade the clip will have), and stops it. */
export function useClipPreview(buffer: AudioBuffer | null) {
  const [isPlaying, setIsPlaying] = useState(false);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  const stop = useCallback(() => {
    const source = sourceRef.current;
    sourceRef.current = null;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    setIsPlaying(false);
  }, []);

  // A new song (or leaving the picker) stops the old preview.
  useEffect(() => stop, [buffer, stop]);

  const play = useCallback(
    async (range: ClipRange, fade: boolean) => {
      if (!buffer) return;
      stop();
      const context = getAudioContext();
      if (context.state === "suspended") await context.resume();

      const gain = context.createGain();
      const now = context.currentTime;
      if (fade) {
        const edge = Math.min(CLIP_FADE_SECONDS, range.length / 2);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(1, now + edge);
        gain.gain.setValueAtTime(1, now + range.length - edge);
        gain.gain.linearRampToValueAtTime(0, now + range.length);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        if (sourceRef.current === source) {
          sourceRef.current = null;
          setIsPlaying(false);
        }
      };
      sourceRef.current = source;
      source.start(now, range.start, range.length);
      setIsPlaying(true);
    },
    [buffer, stop]
  );

  return { play, stop, isPlaying };
}
