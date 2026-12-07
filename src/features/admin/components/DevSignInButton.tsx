"use client";

import { useState, useTransition } from "react";
import { Zap } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

import { ADMIN_COPY } from "../copy";
import { devSignIn } from "../server/actions";

const copy = ADMIN_COPY.signIn;

/** Local development only: rendered by `SignInPage` when `isDevSignInEnabled`, and the action refuses otherwise. */
export function DevSignInButton() {
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  const onClick = () => {
    setFailed(false);
    startTransition(async () => {
      // On success the action redirects, so a returned value is always a failure.
      await devSignIn();
      setFailed(true);
    });
  };

  return (
    <div className="flex flex-col gap-2 border-t border-dashed pt-5">
      <Button type="button" variant="outline" size="lg" className="h-11" disabled={isPending} onClick={onClick}>
        <Zap aria-hidden />
        {copy.devSubmit}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {copy.devError}
        </p>
      )}
    </div>
  );
}
