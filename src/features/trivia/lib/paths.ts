/** The builder of one trivia, inside the panel. */
export function triviaBuilderPath(id: string): string {
  return `/admin/trivias/${id}`;
}

/** The public page of a published trivia (#9). */
export function triviaPublicPath(slug: string): string {
  return `/trivias/${slug}`;
}
