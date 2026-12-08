import { LEADERBOARD_COPY } from "../copy";
import type { ResultsLeaderboard } from "../types/leaderboard";

import { LeaderboardList } from "./LeaderboardList";

/** The trivia's leaderboard on the results screen, in the trivia's own colors, the player's entry marked. */
export function ResultsBoard({ board }: { board: ResultsLeaderboard }) {
  return (
    <section aria-labelledby="results-board" className="flex flex-col gap-3">
      <h2 id="results-board" className="font-(family-name:--t-font-heading) text-xl font-bold">
        {LEADERBOARD_COPY.title}
      </h2>
      <LeaderboardList variant="themed" entries={board.entries} you={board.you} />
    </section>
  );
}
