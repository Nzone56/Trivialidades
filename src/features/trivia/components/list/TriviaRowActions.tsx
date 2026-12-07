"use client";

import { useTransition } from "react";
import { Copy, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/components/ui/alert-dialog";
import { Button } from "@/shared/components/ui/button";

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
      <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`${copy.duplicate}: ${title}`} disabled={isPending} onClick={duplicate}>
        <Copy aria-hidden="true" />
      </Button>
      {status === "draft" && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 text-destructive hover:bg-muted hover:text-destructive"
              aria-label={`${copy.delete}: ${title}`}
              disabled={isPending}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{copy.deleteTitle(title)}</AlertDialogTitle>
              <AlertDialogDescription>{copy.deleteBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="h-11">{copy.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" className="h-11" onClick={remove}>
                {copy.delete}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
