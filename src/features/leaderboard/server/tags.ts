/** Cache tag of one trivia's leaderboard. `finishPlay` (a new ranked play) and the admin's moderation refresh it. */
export function leaderboardTag(triviaId: string): string {
  return `leaderboard:${triviaId}`;
}
