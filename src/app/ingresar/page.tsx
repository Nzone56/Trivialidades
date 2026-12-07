import type { Metadata } from "next";

import { IdentityPage } from "@/features/players/components/IdentityPage";
import { PLAYERS_COPY } from "@/features/players/copy";

export const metadata: Metadata = {
  title: PLAYERS_COPY.identity.metaTitle,
  description: PLAYERS_COPY.identity.metaDescription,
  // A step of the play flow, not a page to land on from search.
  robots: { index: false, follow: false },
};

export default function PlayerSignInRoute({ searchParams }: PageProps<"/ingresar">) {
  return <IdentityPage searchParams={searchParams} />;
}
