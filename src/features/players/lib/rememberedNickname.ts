/** The last nickname a guest used on this device, so returning guests skip typing it (CLAUDE.md §4). Display only. */
export const NICKNAME_STORAGE_KEY = "trivialidades:nickname";

/** Reads the remembered nickname; null when storage is unavailable (private mode, blocked) or empty. */
export function readRememberedNickname(): string | null {
  try {
    return window.localStorage.getItem(NICKNAME_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function writeRememberedNickname(nickname: string | null): void {
  try {
    if (nickname) window.localStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
    else window.localStorage.removeItem(NICKNAME_STORAGE_KEY);
  } catch {
    // Storage unavailable: the guest just types the nickname again next time.
  }
}
