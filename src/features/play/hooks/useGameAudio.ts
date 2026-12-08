import { useCallback, useEffect, useRef, useState } from "react";

import { playSound } from "@/features/trivia/lib/soundBrowser";
import type { SoundKey, Sounds } from "@/features/trivia/types/customization";

import { createClipPlayer, type ClipPlayer } from "../lib/clipPlayer";

export interface GameAudio {
  /** Call from the "Comenzar" tap: unlocks audio on phones. */
  unlock(): void;
  playClip(path: string): void;
  pauseClip(): void;
  resumeClip(): void;
  stopClip(): void;
  preloadClip(path: string): void;
  /** Plays one of the trivia's sound effects, if it is on and the player hasn't muted. */
  effect(key: SoundKey): void;
  isClipPlaying: boolean;
  muted: boolean;
  setMuted(muted: boolean): void;
}

/** The play screen's audio: the question clips, the intro music and the trivia's sound effects, all behind one mute. */
export function useGameAudio(sounds: Sounds): GameAudio {
  const player = useRef<ClipPlayer | null>(null);
  const [isClipPlaying, setIsClipPlaying] = useState(false);
  const [muted, setMutedState] = useState(false);
  const mutedRef = useRef(false);
  const unsubscribe = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      unsubscribe.current?.();
      player.current?.pause();
    },
    []
  );

  const unlock = useCallback(() => {
    if (player.current) return;
    try {
      player.current = createClipPlayer();
      player.current.setMuted(mutedRef.current);
      unsubscribe.current = player.current.subscribe(setIsClipPlaying);
    } catch {
      // No audio support: the game still plays, silently.
    }
  }, []);

  const setMuted = useCallback((next: boolean) => {
    mutedRef.current = next;
    setMutedState(next);
    player.current?.setMuted(next);
  }, []);

  const effect = useCallback(
    (key: SoundKey) => {
      const sound = sounds[key];
      if (!sound.enabled || mutedRef.current || !player.current) return;
      try {
        playSound(sound.source, sound.volume);
      } catch {
        // A sound that fails to play never stops the game.
      }
    },
    [sounds]
  );

  return {
    unlock,
    playClip: useCallback((path: string) => player.current?.play(path), []),
    pauseClip: useCallback(() => player.current?.pause(), []),
    resumeClip: useCallback(() => player.current?.resume(), []),
    stopClip: useCallback(() => player.current?.pause(), []),
    preloadClip: useCallback((path: string) => player.current?.preload(path), []),
    effect,
    isClipPlaying,
    muted,
    setMuted,
  };
}
