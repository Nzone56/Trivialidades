"use client";

import { useTransition } from "react";
import { Copy, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";
import { toast } from "sonner";

import { PillButton } from "@/shared/components/brand/button/PillButton";
import { RollText } from "@/shared/components/brand/text/RollText";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/components/ui/alert-dialog";

import { TRIVIA_COPY } from "../../copy";
import { triviaBuilderPath } from "../../lib/paths";
import { deleteTrivia, duplicateTrivia } from "../../server/actions";

const copy = TRIVIA_COPY.list;

interface TriviaRowActionsProps {
  id: string;
  title: string;
  status: "draft" | "published";
}

/** Duplicate (opens the copy) and, for drafts, delete after a confirmation. Sits above the row's stretched link. */
export function TriviaRowActions({ id, title, status }: TriviaRowActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const duplicate = () =>
    startTransition(async () => {
      const result = await duplicateTrivia(id);
      if (!result.ok) return void toast.error(result.error);
      toast.success(copy.duplicated);
      router.push(triviaBuilderPath(result.id));
    });

  const remove = () =>
    startTransition(async () => {
      const result = await deleteTrivia(id);
      if (result.ok) toast.success(copy.deleted);
      else toast.error(result.error);
    });

  return (
    <div className="relative z-10 flex shrink-0 items-center" role="group" aria-label={copy.actionsFor(title)}>
      <PillButton type="button" variant="ghost" size="icon" aria-label={`${copy.duplicate}: ${title}`} disabled={isPending} onClick={duplicate}>
        <Copy aria-hidden="true" />
      </PillButton>
      {status === "draft" && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <PillButton type="button" variant="danger-ghost" size="icon" aria-label={`${copy.delete}: ${title}`} disabled={isPending}>
              <Trash2 aria-hidden="true" />
            </PillButton>
          </AlertDialogTrigger>
          <AlertDialogContent className="gap-8 rounded-xl bg-card p-6 ring-border sm:p-8">
            <AlertDialogHeader>
              <AlertDialogTitle className="font-display text-2xl font-bold tracking-tight text-balance">{copy.deleteTitle(title)}</AlertDialogTitle>
              <AlertDialogDescription className="text-base">{copy.deleteBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogPrimitive.Cancel asChild>
                <PillButton variant="outline">
                  <RollText>{copy.cancel}</RollText>
                </PillButton>
              </AlertDialogPrimitive.Cancel>
              <AlertDialogPrimitive.Action asChild>
                <PillButton variant="danger" onClick={remove}>
                  <Trash2 aria-hidden="true" />
                  <RollText>{copy.delete}</RollText>
                </PillButton>
              </AlertDialogPrimitive.Action>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
