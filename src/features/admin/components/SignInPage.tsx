import { ADMIN_COPY } from "../copy";
import { isDevSignInEnabled } from "../lib/devSignIn";

import { DevSignInButton } from "./DevSignInButton";
import { SignInForm } from "./SignInForm";

export function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">{ADMIN_COPY.signIn.title}</h1>
        <p className="text-muted-foreground">{ADMIN_COPY.signIn.lead}</p>
      </header>
      <SignInForm />
      {isDevSignInEnabled(process.env) && <DevSignInButton />}
    </main>
  );
}
