/** Nickname rules (CLAUDE.md §4, #7): trimmed, 2–20 characters, no invisible characters, not on the blocked list. */
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 20;

/** Trims, collapses inner whitespace and composes accents, so "  Ana   María " and "Ana María" are the same nickname. */
export function normalizeNickname(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/gu, " ");
}

/** Length in code points, so an emoji or an accented letter counts once. */
export function nicknameLength(nickname: string): number {
  return [...nickname].length;
}

/** Control, format (zero-width, bidi overrides) and unassigned characters: they hide or spoof text on the leaderboard. */
export function hasInvisibleCharacters(nickname: string): boolean {
  return /[\p{Cc}\p{Cf}\p{Cn}\p{Co}\p{Cs}]/u.test(nickname);
}

// Basic list, Spanish (Colombia first) and English. Stems match anywhere in the folded text; words only as a whole word
// (optionally plural), so "cálculo" or "computadora" are not caught by short words.
const BLOCKED_STEMS = [
  "hijueputa",
  "hijodeputa",
  "hijueput",
  "malparid",
  "gonorrea",
  "mierda",
  "pendej",
  "maricon",
  "culiad",
  "fuck",
  "shit",
  "bitch",
  "nigger",
  "nigga",
  "faggot",
  "whore",
  "pussy",
  "hitler",
];
const BLOCKED_WORDS = ["puta", "puto", "marica", "verga", "culo", "perra", "zorra", "cono", "polla", "pija", "picha", "hp", "hpta", "nazi", "cunt", "slut"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

/** Lowercase, no accents, leetspeak undone: "P3ndéj0" → "pendejo". Non-letters become spaces. */
export function foldForMatching(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[0-9@$!]/g, (char) => LEET[char] ?? char)
    .replace(/[^a-z]+/g, " ")
    .trim();
}

/** True when the nickname contains a blocked word, even spaced out or disguised ("p u t a", "m1erda"). */
export function isBlockedNickname(nickname: string): boolean {
  const folded = foldForMatching(nickname);
  const joined = folded.replace(/ /g, "");
  if (BLOCKED_STEMS.some((stem) => joined.includes(stem))) return true;
  const words = folded.split(" ");
  // Single letters spelled out with spaces ("p u t a") are joined back into one word.
  const spelled = words.every((word) => word.length === 1) ? [joined] : [];
  return [...words, ...spelled].some((word) => BLOCKED_WORDS.some((blocked) => word === blocked || word === `${blocked}s` || word === `${blocked}es`));
}
