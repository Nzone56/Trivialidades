"use client";

import { useState, useTransition } from "react";

import { PillButton } from "@/shared/components/brand/button/PillButton";
import { GoogleMark } from "@/shared/components/brand/logo/GoogleMark";
import { RollText } from "@/shared/components/brand/text/RollText";

import { continueWithGoogle } from "../server/actions";

interface GoogleButtonProps {
  label: string;
  returnTo: string;
  variant?: "paper" | "outline";
}

/** Starts Google sign-in (or, for a guest, linking). On success the action redirects to Google. */
export function GoogleButton({ label, returnTo, variant = "paper" }: GoogleButtonProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const onClick = () => {
    setError(null);
    startTransition(async () => {
      const result = await continueWithGoogle(returnTo);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <PillButton type="button" variant={variant} size="lg" className="w-full" disabled={isPending} onClick={onClick}>
        <GoogleMark />
        <RollText>{label}</RollText>
      </PillButton>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
