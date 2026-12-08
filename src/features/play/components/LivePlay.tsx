"use client";

import { useMemo, useState } from "react";

import { ResultsBoard } from "@/features/leaderboard/components/ResultsBoard";
import { PlayerIdentityStep } from "@/features/players/components/PlayerIdentityStep";
import { PLAYERS_COPY } from "@/features/players/copy";
import type { Player } from "@/features/players/types/player";
import { triviaPublicPath } from "@/features/trivia/lib/paths";
import type { PublicTrivia } from "@/features/trivia/server/queries";
import { Bezel } from "@/shared/components/brand/surface/Bezel";
import { Tag } from "@/shared/components/brand/tag/Tag";

import { PLAY_COPY } from "../copy";
import type { PlayBackend } from "../lib/backend";
import { answerQuestion, finishPlay, showQuestion, startPlay } from "../server/actions";

import { PlayGame } from "./PlayGame";

interface LivePlayProps {
  trivia: PublicTrivia;
  player: Player | null;
  googleEnabled: boolean;
  /** This page's path, where Google returns to. */
  returnPath: string;
}

/** A real play: the player says who they are, then the game runs against the scoring Server Actions. */
export function LivePlay({ trivia, player, googleEnabled, returnPath }: LivePlayProps) {
  const [name, setName] = useState<string | null>(null);
  const backend = useMemo<PlayBackend>(
    () => ({
      start: () => startPlay({ triviaId: trivia.id }),
      show: (playId, questionId) => showQuestion({ playId, questionId }),
      answer: (playId, questionId, optionId) => answerQuestion({ playId, questionId, optionId }),
      finish: (playId) => finishPlay({ playId }),
    }),
    [trivia.id]
  );

  if (name === null) {
    return (
      <main className="flex w-full flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="flex w-full max-w-md flex-col gap-6">
          <Tag>{PLAYERS_COPY.identity.eyebrow}</Tag>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">{trivia.title}</h1>
          <p className="text-lg text-muted-foreground">{PLAYERS_COPY.identity.lead}</p>
          <Bezel innerClassName="flex flex-col gap-6 p-5 sm:p-7">
            <PlayerIdentityStep player={player} googleEnabled={googleEnabled} returnTo={returnPath} onContinue={({ name: chosen }) => setName(chosen)} />
          </Bezel>
        </div>
      </main>
    );
  }

  return (
    <main className="flex w-full flex-1 flex-col">
      <PlayGame
        trivia={trivia}
        backend={backend}
        playerName={name}
        isPreview={false}
        exit={{ href: triviaPublicPath(trivia.slug), label: PLAY_COPY.results.back }}
        renderResults={(result) => result.leaderboard && <ResultsBoard board={result.leaderboard} />}
      />
    </main>
  );
}
