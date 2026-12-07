import Link from "next/link";

import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { Bezel } from "@/shared/components/brand/surface/Bezel";
import { Reveal } from "@/shared/components/motion/Reveal";
import { SplitReveal } from "@/shared/components/motion/SplitReveal";

import { ADMIN_COPY } from "../copy";
import { isDevSignInEnabled } from "../lib/devSignIn";

import { DevSignInButton } from "./DevSignInButton";
import { SignInForm } from "./SignInForm";

export function SignInPage() {
  return (
    <main className="grid w-full flex-1 grid-cols-1 lg:min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-16 px-4 pt-6 pb-10 sm:px-8 lg:border-r lg:py-10">
        <Link href="/" className="w-fit font-display text-lg font-bold tracking-tight transition-colors duration-300 hover:text-primary">
          {ADMIN_COPY.brand}
        </Link>
        <div className="flex flex-col gap-6">
          <Equalizer bars={7} className="h-12 text-primary" />
          <SplitReveal as="h1" className="max-w-xl font-display text-headline font-extrabold text-balance">
            {ADMIN_COPY.signIn.title}
          </SplitReveal>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 pb-16 sm:px-8 lg:py-10">
        <Reveal delay={0.35} onScroll={false} className="flex w-full max-w-md flex-col gap-6">
          <p className="text-lg text-muted-foreground">{ADMIN_COPY.signIn.lead}</p>
          <Bezel innerClassName="flex flex-col gap-6 p-5 sm:p-7">
            <SignInForm />
            {isDevSignInEnabled(process.env) && <DevSignInButton />}
          </Bezel>
        </Reveal>
      </section>
    </main>
  );
}
