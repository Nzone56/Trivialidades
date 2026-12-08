/** The builder of one trivia, inside the panel. */
export function triviaBuilderPath(id: string): string {
  return `/admin/trivias/${id}`;
}

/** The public page of a published trivia (#9). */
export function triviaPublicPath(slug: string): string {
  return `/trivias/${slug}`;
}

/** The play screen of a published trivia (#8). */
export function triviaPlayPath(slug: string): string {
  return `${triviaPublicPath(slug)}/jugar`;
}

/** The admin's "Vista previa" of a trivia: plays the saved version without recording anything. */
export function triviaPreviewPath(id: string): string {
  return `${triviaBuilderPath(id)}/vista-previa`;
}

/** The admin's moderation of a trivia's leaderboard (#9). */
export function triviaRankingPath(id: string): string {
  return `${triviaBuilderPath(id)}/ranking`;
}
