"use client";

import { useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";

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
    <Button type="button" className="h-11" disabled={isPending} onClick={create}>
      <Plus aria-hidden="true" />
      {isPending ? TRIVIA_COPY.list.creating : TRIVIA_COPY.list.create}
    </Button>
  );
}
