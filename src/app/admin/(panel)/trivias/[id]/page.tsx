import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TriviaBuilder } from "@/features/trivia/components/builder/TriviaBuilder";
import { TRIVIA_COPY } from "@/features/trivia/copy";
import { getTriviaForBuilder } from "@/features/trivia/server/queries";
import { triviaIdSchema } from "@/features/trivia/types/trivia";

export const metadata: Metadata = {
  title: TRIVIA_COPY.builder.metaTitle,
};

export default async function TriviaBuilderRoute({ params }: PageProps<"/admin/trivias/[id]">) {
  const { id } = await params;
  if (!triviaIdSchema.safeParse(id).success) notFound();
  const trivia = await getTriviaForBuilder(id);
  if (!trivia) notFound();
  // Keyed by id so opening another trivia (e.g. a fresh copy) starts a fresh builder state.
  return <TriviaBuilder key={trivia.draft.id} initialDraft={trivia.draft} meta={trivia.meta} />;
}
