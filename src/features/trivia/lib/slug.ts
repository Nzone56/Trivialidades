import { SLUG_MAX } from "../types/trivia";

const FALLBACK = "trivia";

/** "¿Qué canción es? — Años 80" → "que-cancion-es-anos-80". Never empty. */
export function slugify(text: string, max = SLUG_MAX): string {
  const slug = text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
  return slug || FALLBACK;
}

/**
 * The first free slug: `base`, then `base-2`, `base-3`… `isTaken` is checked in order, so callers pass a set of
 * slugs already loaded. The suffix always fits inside `max`.
 */
export function uniqueSlug(base: string, isTaken: (slug: string) => boolean, max = SLUG_MAX): string {
  if (!isTaken(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, max - suffix.length).replace(/-+$/g, "")}${suffix}`;
    if (!isTaken(candidate)) return candidate;
  }
}
