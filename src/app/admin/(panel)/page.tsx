import type { Metadata } from "next";

import { PanelHome } from "@/features/admin/components/PanelHome";
import { ADMIN_COPY } from "@/features/admin/copy";
import { requireAdmin } from "@/features/admin/server/auth";
import { NewTriviaButton } from "@/features/trivia/components/list/NewTriviaButton";
import { TriviaList } from "@/features/trivia/components/list/TriviaList";
import { listTriviasForAdmin } from "@/features/trivia/server/queries";

export const metadata: Metadata = {
  title: ADMIN_COPY.panel.metaTitle,
};

export default async function AdminHomeRoute() {
  const [admin, trivias] = await Promise.all([requireAdmin(), listTriviasForAdmin()]);
  return (
    <PanelHome admin={admin} actions={<NewTriviaButton />}>
      <TriviaList trivias={trivias} />
    </PanelHome>
  );
}
