"use client";

import { useMemo, useReducer, useState, useTransition } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ADMIN_HOME_PATH } from "@/features/admin/lib/paths";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

import { TRIVIA_COPY } from "../../copy";
import { useUnsavedChangesWarning } from "../../hooks/useUnsavedChangesWarning";
import { builderReducer, initBuilderState } from "../../lib/builderReducer";
import { saveTrivia, setTriviaPublished } from "../../server/actions";
import type { ActionResult, TriviaDraft, TriviaMeta } from "../../types/trivia";

import { GeneralTab } from "./GeneralTab";
import { QuestionsTab } from "./QuestionsTab";

const copy = TRIVIA_COPY.builder;

interface TriviaBuilderProps {
  initialDraft: TriviaDraft;
  meta: TriviaMeta;
}

/** The problems list sits on the page; the toast only points at it. */
function notifyFailure(result: Extract<ActionResult, { ok: false }>) {
  toast.error(result.problems?.length ? copy.problemsTitle : result.error);
}

/**
 * The trivia builder. The whole trivia is one serializable draft edited through `builderReducer`; "Guardar" sends it
 * whole to `saveTrivia`. Publishing saves pending changes first, then asks the server to publish.
 */
export function TriviaBuilder({ initialDraft, meta }: TriviaBuilderProps) {
  const router = useRouter();
  const [state, dispatch] = useReducer(builderReducer, initialDraft, (draft) => initBuilderState(draft, meta.isSlugLocked));
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initialDraft));
  const [problems, setProblems] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<"save" | "publish" | null>(null);

  const draftJson = useMemo(() => JSON.stringify(state.draft), [state.draft]);
  const isDirty = draftJson !== savedJson;
  const isPublished = meta.status === "published";
  useUnsavedChangesWarning(isDirty, copy.leaveConfirm);

  const save = async (): Promise<boolean> => {
    const snapshot = draftJson;
    const result = await saveTrivia(state.draft);
    if (!result.ok) {
      setProblems(result.problems ?? []);
      notifyFailure(result);
      return false;
    }
    setSavedJson(snapshot);
    setProblems([]);
    return true;
  };

  const onSave = () => {
    setPendingAction("save");
    startTransition(async () => {
      if (await save()) toast.success(copy.saved);
      setPendingAction(null);
    });
  };

  const onTogglePublished = () => {
    setPendingAction("publish");
    startTransition(async () => {
      if (!isDirty || (await save())) {
        const result = await setTriviaPublished(state.draft.id, !isPublished);
        if (result.ok) {
          setProblems([]);
          toast.success(isPublished ? copy.unpublished : copy.published);
          router.refresh();
        } else {
          setProblems(result.problems ?? []);
          notifyFailure(result);
        }
      }
      setPendingAction(null);
    });
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pb-16 sm:px-6">
      <header className="sticky top-0 z-10 -mx-4 flex flex-col gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
            <Link href={ADMIN_HOME_PATH} aria-label={copy.back}>
              <ArrowLeft aria-hidden="true" />
            </Link>
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{state.draft.title || TRIVIA_COPY.untitled}</h1>
          <Badge variant={isPublished ? "default" : "secondary"}>{TRIVIA_COPY.status[meta.status]}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <p className="flex-1 text-sm text-muted-foreground" aria-live="polite">
            {isDirty ? copy.unsaved : ""}
          </p>
          <Button type="button" variant="outline" className="h-11" disabled={isPending} onClick={onTogglePublished}>
            {pendingAction === "publish" ? copy.publishing : isPublished ? copy.unpublish : copy.publish}
          </Button>
          <Button type="button" className="h-11" disabled={isPending || !isDirty} onClick={onSave}>
            {pendingAction === "save" ? copy.saving : copy.save}
          </Button>
        </div>
      </header>

      {problems.length > 0 && (
        <section role="alert" className="flex flex-col gap-2 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p className="font-medium">{copy.problemsTitle}</p>
          <ul className="list-disc pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </section>
      )}

      <Tabs defaultValue="general" className="gap-6">
        <TabsList className="grid h-11 w-full grid-cols-2">
          <TabsTrigger value="general">{copy.tabs.general}</TabsTrigger>
          <TabsTrigger value="questions">
            {copy.tabs.questions} ({state.draft.questions.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <GeneralTab draft={state.draft} isSlugLocked={meta.isSlugLocked} dispatch={dispatch} />
        </TabsContent>
        <TabsContent value="questions">
          <QuestionsTab questions={state.draft.questions} dispatch={dispatch} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
