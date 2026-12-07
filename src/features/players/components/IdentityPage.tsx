import { Suspense } from "react";
import Link from "next/link";

import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Bezel } from "@/shared/components/brand/surface/Bezel";
import { Tag } from "@/shared/components/brand/tag/Tag";
import { Reveal } from "@/shared/components/motion/Reveal";
import { SplitReveal } from "@/shared/components/motion/SplitReveal";
import { isGoogleConfigured } from "@/shared/lib/auth/auth";
import { getServerEnv } from "@/shared/lib/env";

import { PLAYERS_COPY } from "../copy";
import { identityErrorMessage } from "../lib/identityError";
import { RETURN_PARAM, safeReturnPath } from "../lib/paths";
import { getPlayer } from "../server/identity";

import { IdentityStepSkeleton } from "./IdentityStepSkeleton";
import { PlayerIdentityStep } from "./PlayerIdentityStep";

const copy = PLAYERS_COPY.identity;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function googleEnabled(): boolean {
  try {
    return isGoogleConfigured(getServerEnv());
  } catch {
    return false;
  }
}

/** Dynamic part: reads the session and the query, so it renders inside Suspense. */
async function IdentityStep({ searchParams }: { searchParams: SearchParams }) {
  const [params, player] = await Promise.all([searchParams, getPlayer()]);
  return (
    <PlayerIdentityStep
      player={player}
      googleEnabled={googleEnabled()}
      returnTo={safeReturnPath(params[RETURN_PARAM])}
      initialError={identityErrorMessage(params.error)}
    />
  );
}

/** `/ingresar`: the identity step on its own page. The play flow (#8) sends players here or embeds `PlayerIdentityStep`. */
export function IdentityPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="grid w-full flex-1 grid-cols-1 lg:min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-12 px-4 pt-6 pb-10 sm:px-8 lg:border-r lg:py-10">
        <Link href="/" className="w-fit font-display text-lg font-bold tracking-tight transition-colors duration-300 hover:text-primary">
          Trivialidades
        </Link>
        <div className="flex flex-col gap-6">
          <Tag>{copy.eyebrow}</Tag>
          <Equalizer bars={7} className="h-12 text-primary" />
          <SplitReveal as="h1" className="max-w-xl font-display text-headline font-extrabold text-balance">
            {copy.title}
          </SplitReveal>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 pb-16 sm:px-8 lg:py-10">
        <Reveal delay={0.35} onScroll={false} className="flex w-full max-w-md flex-col gap-6">
          <p className="text-lg text-muted-foreground">{copy.lead}</p>
          <Bezel innerClassName="flex flex-col gap-6 p-5 sm:p-7">
            <Suspense fallback={<IdentityStepSkeleton />}>
              <IdentityStep searchParams={searchParams} />
            </Suspense>
          </Bezel>
        </Reveal>
      </section>
    </main>
  );
}
