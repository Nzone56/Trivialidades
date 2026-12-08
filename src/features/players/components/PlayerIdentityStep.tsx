"use client";

import { useState, useTransition } from "react";
import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";

import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { Tag } from "@/shared/components/brand/tag/Tag";
import { RollText } from "@/shared/components/brand/text/RollText";

import { PLAYERS_COPY } from "../copy";
import { useRememberedNickname } from "../hooks/useRememberedNickname";
import { setNickname, signInAsGuest, signOutPlayer } from "../server/actions";
import type { Player } from "../types/player";

import { GoogleButton } from "./GoogleButton";
import { NicknameForm } from "./NicknameForm";

const copy = PLAYERS_COPY.identity;

interface PlayerIdentityStepProps {
  /** The signed-in player from `getPlayer()`, or null. */
  player: Player | null;
  googleEnabled: boolean;
  /** Where to go once identified (a same-site path). Also where Google returns to. */
  returnTo: string;
  /** A message from a failed Google redirect. */
  initialError?: string | null;
  /** For the play flow: called instead of navigating to `returnTo`. */
  onContinue?: (player: { name: string }) => void;
}

/**
 * Who is playing: Google or a guest nickname for a new visitor, "Continuar como …" for a returning one (signed in, or a
 * guest whose nickname this device remembers), plus renaming, saving a guest with Google and "No soy yo".
 */
export function PlayerIdentityStep({ player, googleEnabled, returnTo, initialError = null, onContinue }: PlayerIdentityStepProps) {
  const router = useRouter();
  const [remembered, setRemembered] = useRememberedNickname();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [isPending, startTransition] = useTransition();

  const proceed = (name: string) => {
    if (onContinue) onContinue({ name });
    else router.push(returnTo);
  };

  const onGuestSuccess = (name: string) => {
    setRemembered(name);
    proceed(name);
  };

  const continueAsRemembered = (nickname: string) => {
    setError(null);
    startTransition(async () => {
      const result = await signInAsGuest({ nickname });
      if (result.ok) onGuestSuccess(result.name);
      else setError(result.error);
    });
  };

  const notMe = () => {
    setRemembered(null);
    startTransition(() => signOutPlayer(returnTo));
  };

  const errorAlert = error && (
    <p role="alert" className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {error}
    </p>
  );

  if (player) {
    if (editing) {
      return (
        <NicknameForm
          defaultNickname={player.name}
          submitLabel={copy.saveName}
          onSubmit={(nickname) => setNickname({ nickname })}
          onSuccess={(name) => {
            if (player.isGuest) setRemembered(name);
            setEditing(false);
            router.refresh();
          }}
          onCancel={() => setEditing(false)}
        />
      );
    }

    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate font-display text-2xl font-bold">{player.name}</p>
          {player.isGuest && <Tag>{copy.guestBadge}</Tag>}
        </div>
        {errorAlert}
        <PillButton type="button" size="lg" className="w-full justify-between" disabled={isPending} onClick={() => proceed(player.name)}>
          <span className="min-w-0 truncate">{copy.continueAs(player.name)}</span>
          <PillIcon>
            <ArrowUpRight />
          </PillIcon>
        </PillButton>
        {player.isGuest && googleEnabled && (
          <div className="flex flex-col gap-2 border-t border-dashed pt-5">
            <GoogleButton label={copy.saveWithGoogle} returnTo={returnTo} variant="outline" />
            <p className="text-sm text-muted-foreground">{copy.saveWithGoogleHint}</p>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <PillButton type="button" variant="ghost" disabled={isPending} onClick={() => setEditing(true)}>
            <RollText>{copy.changeName}</RollText>
          </PillButton>
          <PillButton type="button" variant="ghost" disabled={isPending} onClick={notMe}>
            <RollText>{isPending ? copy.signingOut : copy.notMe}</RollText>
          </PillButton>
        </div>
      </div>
    );
  }

  const showRemembered = remembered !== null && !editing;

  return (
    <div className="flex flex-col gap-5">
      {errorAlert}
      {googleEnabled && (
        <>
          <GoogleButton label={copy.google} returnTo={returnTo} />
          <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            {copy.or}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      {showRemembered ? (
        <div className="flex flex-col gap-2">
          <PillButton type="button" size="lg" className="w-full justify-between" disabled={isPending} onClick={() => continueAsRemembered(remembered)}>
            <span className="min-w-0 truncate">{isPending ? copy.submitting : copy.continueAs(remembered)}</span>
            <PillIcon>
              <ArrowUpRight />
            </PillIcon>
          </PillButton>
          <PillButton type="button" variant="ghost" className="w-full" disabled={isPending} onClick={() => setEditing(true)}>
            <RollText>{copy.useOtherName}</RollText>
          </PillButton>
        </div>
      ) : (
        <NicknameForm
          defaultNickname={remembered ?? ""}
          submitLabel={copy.guestSubmit}
          onSubmit={(nickname) => signInAsGuest({ nickname })}
          onSuccess={onGuestSuccess}
          onCancel={remembered !== null ? () => setEditing(false) : undefined}
        />
      )}
    </div>
  );
}
