"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";

import { PillButton } from "@/shared/components/brand/button/PillButton";
import { RollText } from "@/shared/components/brand/text/RollText";

import { ADMIN_COPY } from "../copy";
import { signOut } from "../server/actions";

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <PillButton type="button" variant="ghost" size="sm" disabled={isPending} onClick={() => startTransition(() => signOut())}>
      <LogOut aria-hidden="true" />
      <RollText>{isPending ? ADMIN_COPY.panel.signingOut : ADMIN_COPY.panel.signOut}</RollText>
    </PillButton>
  );
}
