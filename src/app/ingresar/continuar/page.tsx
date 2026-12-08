import { Suspense } from "react";
import type { Metadata } from "next";

import { ContinueRedirect } from "@/features/players/components/ContinueRedirect";
import { PLAYERS_COPY } from "@/features/players/copy";

export const metadata: Metadata = {
  title: PLAYERS_COPY.identity.metaTitle,
  robots: { index: false, follow: false },
};

/** Google returns here (through `/api/auth/callback/google`); the page bounces on to the destination, same-site. */
export default function PlayerContinueRoute() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <Suspense fallback={<p className="text-lg text-muted-foreground">{PLAYERS_COPY.identity.continuing}</p>}>
        <ContinueRedirect />
      </Suspense>
    </main>
  );
}
