import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PreviewPlay } from "@/features/play/components/PreviewPlay";
import { PLAY_COPY } from "@/features/play/copy";
import { previewFromDraft } from "@/features/play/lib/preview";
import { triviaBuilderPath } from "@/features/trivia/lib/paths";
import { getTriviaForBuilder } from "@/features/trivia/server/queries";
import { triviaIdSchema } from "@/features/trivia/types/trivia";

export const metadata: Metadata = {
  title: PLAY_COPY.preview.metaTitle,
};

/** Admin only (the panel layout and `getTriviaForBuilder` both check): plays the saved trivia, drafts included. */
export default async function TriviaPreviewRoute({ params }: PageProps<"/admin/trivias/[id]/vista-previa">) {
  const { id } = await params;
  if (!triviaIdSchema.safeParse(id).success) notFound();
  const loaded = await getTriviaForBuilder(id);
  if (!loaded) notFound();
  const { trivia, answerKey } = previewFromDraft(loaded.draft);
  return <PreviewPlay trivia={trivia} answerKey={answerKey} backHref={triviaBuilderPath(id)} />;
}
