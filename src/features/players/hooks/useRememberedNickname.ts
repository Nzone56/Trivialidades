"use client";

import { useCallback, useSyncExternalStore } from "react";

import { NICKNAME_STORAGE_KEY, readRememberedNickname, writeRememberedNickname } from "../lib/rememberedNickname";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === NICKNAME_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The guest's last nickname on this device, as `[nickname, setNickname]`. Null on the server and when nothing is stored. */
export function useRememberedNickname(): [string | null, (nickname: string | null) => void] {
  const nickname = useSyncExternalStore(subscribe, readRememberedNickname, () => null);
  const setNickname = useCallback((next: string | null) => {
    writeRememberedNickname(next);
    for (const listener of listeners) listener();
  }, []);
  return [nickname, setNickname];
}
