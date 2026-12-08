import { Play } from "lucide-react";
import Image from "next/image";

import { mediaUrl } from "@/features/media/lib/paths";

import { PLAY_COPY } from "../copy";

import { ThemedButton } from "./ThemedButton";

const copy = PLAY_COPY.start;

interface StartScreenProps {
  title: string;
  description: string;
  coverPath: string | null;
  questionCount: number;
  playerName: string | null;
  isPreview: boolean;
  isStarting: boolean;
  error: string | null;
  onStart(): void;
}

/** Before the first question: the tap on "Comenzar" is what unlocks audio on phones. */
export function StartScreen({ title, description, coverPath, questionCount, playerName, isPreview, isStarting, error, onStart }: StartScreenProps) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-4 py-10 sm:px-8">
      {coverPath && (
        <div className="relative aspect-video w-full overflow-hidden rounded-(--t-radius) bg-(--t-surface)">
          <Image src={mediaUrl(coverPath)} alt="" fill unoptimized priority sizes="(min-width: 640px) 576px, 100vw" className="object-cover" />
        </div>
      )}
      <div className="flex flex-col gap-4">
        <p className="text-xs font-medium tracking-widest text-(--t-text-muted) uppercase">
          {copy.eyebrow} · {copy.questions(questionCount)}
        </p>
        <h1 className="font-(family-name:--t-font-heading) text-5xl leading-none font-bold tracking-tight text-balance sm:text-6xl">{title}</h1>
        {description && <p className="text-lg text-pretty text-(--t-text-muted)">{description}</p>}
      </div>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-(--t-text-muted)">{isPreview ? copy.preview : copy.lead}</p>
        {error && (
          <p role="alert" className="rounded-(--t-radius-inner) bg-(--t-wrong) px-4 py-3 text-sm font-medium text-(--t-wrong-text)">
            {error}
          </p>
        )}
        <ThemedButton size="lg" className="w-full" disabled={isStarting} onClick={onStart}>
          <Play aria-hidden="true" className="size-5" />
          {isStarting ? copy.starting : copy.start}
        </ThemedButton>
        {playerName && <p className="text-center text-sm text-(--t-text-muted)">{copy.playingAs(playerName)}</p>}
      </div>
    </section>
  );
}
