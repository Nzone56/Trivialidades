"use client";

import { useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { RollText } from "@/shared/components/brand/text/RollText";

import { TRIVIA_COPY } from "../../copy";
import { createTrivia } from "../../server/actions";

/** Creates an empty draft; the action redirects to its builder. */
export function NewTriviaButton() {
  const [isPending, startTransition] = useTransition();
  const create = () =>
    startTransition(async () => {
      // On success the action redirects, so a returned value is always a failure.
      const result = await createTrivia();
      if (!result.ok) toast.error(result.error);
    });

  return (
    <PillButton type="button" size="lg" className="w-full justify-between sm:w-auto" disabled={isPending} onClick={create}>
      <RollText>{isPending ? TRIVIA_COPY.list.creating : TRIVIA_COPY.list.create}</RollText>
      <PillIcon className="group-hover/roll:rotate-90">
        <Plus />
      </PillIcon>
    </PillButton>
  );
}
