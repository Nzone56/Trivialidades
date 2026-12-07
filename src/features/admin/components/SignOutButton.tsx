"use client";

import { useTransition } from "react";

import { Button } from "@/shared/components/ui/button";

import { ADMIN_COPY } from "../copy";
import { signOut } from "../server/actions";

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <Button type="button" variant="outline" className="h-11" disabled={isPending} onClick={() => startTransition(() => signOut())}>
      {isPending ? ADMIN_COPY.panel.signingOut : ADMIN_COPY.panel.signOut}
    </Button>
  );
}
