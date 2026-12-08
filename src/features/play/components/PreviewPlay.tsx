"use client";

import { useMemo } from "react";

import type { PublicTrivia } from "@/features/trivia/server/queries";

import { PLAY_COPY } from "../copy";
import { createPreviewBackend } from "../lib/backend";

import { PlayGame } from "./PlayGame";

interface PreviewPlayProps {
  trivia: PublicTrivia;
  /** Question id → correct option id. Only the admin's panel renders this component. */
  answerKey: Record<string, string>;
  backHref: string;
}

/** The admin's "Vista previa": the real play screen, scored in the browser, recorded nowhere. */
export function PreviewPlay({ trivia, answerKey, backHref }: PreviewPlayProps) {
  const backend = useMemo(() => createPreviewBackend(trivia, new Map(Object.entries(answerKey))), [trivia, answerKey]);
  return (
    <main className="flex w-full flex-1 flex-col">
      <PlayGame trivia={trivia} backend={backend} playerName={null} isPreview exit={{ href: backHref, label: PLAY_COPY.preview.back }} />
    </main>
  );
}
