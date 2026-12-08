"use client";

import { useMemo, useReducer, useState, useTransition } from "react";
import { ArrowLeft, Play, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ADMIN_HOME_PATH } from "@/features/admin/lib/paths";
import { PillButton } from "@/shared/components/brand/button/PillButton";
import { Tag, TagDot } from "@/shared/components/brand/tag/Tag";
import { RollText } from "@/shared/components/brand/text/RollText";
import { Reveal } from "@/shared/components/motion/Reveal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

import { TRIVIA_COPY } from "../../copy";
import { useUnsavedChangesWarning } from "../../hooks/useUnsavedChangesWarning";
import { builderReducer, initBuilderState } from "../../lib/builderReducer";
import { triviaPreviewPath, triviaRankingPath } from "../../lib/paths";
import { saveTrivia, setTriviaPublished } from "../../server/actions";
import type { ActionResult, TriviaDraft, TriviaMeta } from "../../types/trivia";

import { CustomizeLayout } from "./customize/CustomizeLayout";
import { FlowTab } from "./customize/FlowTab";
import { IntroTab } from "./customize/IntroTab";
import { SoundsTab } from "./customize/SoundsTab";
import { ThemeTab } from "./customize/ThemeTab";
import { GeneralTab } from "./GeneralTab";
import { PreviewFrame, type PreviewScreen } from "./preview/PreviewFrame";
import { QuestionsTab } from "./QuestionsTab";

const copy = TRIVIA_COPY.builder;

// Big display tabs on a line; the active one gets the accent underline.
const tabTriggerClass =
  "h-14 flex-none px-0 font-display text-2xl font-bold tracking-tight text-muted-foreground transition-colors duration-300 hover:text-foreground data-active:text-foreground after:h-1 after:rounded-full after:bg-primary sm:text-4xl sm:h-16";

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

  const { theme, intro, settings } = state.draft;
  const preview = (screen: PreviewScreen) => <PreviewFrame theme={theme} intro={intro} settings={settings} initialScreen={screen} />;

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
    <main className="mx-auto flex w-full max-w-4xl flex-1 lg:max-w-6xl flex-col gap-10 px-4 pb-24 sm:px-8">
      <header className="sticky top-(--builder-bar-offset) z-20 mt-3 flex flex-col gap-2 rounded-xl bg-card/85 p-2 ring-1 ring-border backdrop-blur-xl lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <PillButton asChild variant="ghost" size="icon" className="shrink-0">
            <Link href={ADMIN_HOME_PATH} aria-label={copy.back}>
              <ArrowLeft aria-hidden="true" />
            </Link>
          </PillButton>
          <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold tracking-tight">{state.draft.title || TRIVIA_COPY.untitled}</h1>
          {isPublished ? (
            <Tag variant="accent" className="shrink-0">
              <TagDot />
              {TRIVIA_COPY.status.published}
            </Tag>
          ) : (
            <Tag className="shrink-0">{TRIVIA_COPY.status.draft}</Tag>
          )}
        </div>
        <div className="flex items-center gap-2">
          <p className="flex-1 pl-2 lg:flex-none" aria-live="polite">
            {isDirty && (
              <Tag variant="warning" className="px-2 sm:px-3">
                <TagDot />
                {/* Only the pulsing dot on small screens; the words stay for screen readers. */}
                <span className="sr-only sm:not-sr-only">{copy.unsaved}</span>
              </Tag>
            )}
          </p>
          <PillButton asChild variant="ghost" size="icon" className="shrink-0">
            <Link href={triviaPreviewPath(state.draft.id)} aria-label={TRIVIA_COPY.builder.preview.playIt} title={TRIVIA_COPY.builder.preview.playItHint}>
              <Play aria-hidden="true" />
            </Link>
          </PillButton>
          <PillButton asChild variant="ghost" size="icon" className="shrink-0">
            <Link href={triviaRankingPath(state.draft.id)} aria-label={TRIVIA_COPY.builder.preview.ranking} title={TRIVIA_COPY.builder.preview.rankingHint}>
              <Trophy aria-hidden="true" />
            </Link>
          </PillButton>
          <PillButton type="button" variant="outline" size="sm" disabled={isPending} onClick={onTogglePublished}>
            <RollText>{pendingAction === "publish" ? copy.publishing : isPublished ? copy.unpublish : copy.publish}</RollText>
          </PillButton>
          <PillButton type="button" size="sm" disabled={isPending || !isDirty} onClick={onSave}>
            <RollText>{pendingAction === "save" ? copy.saving : copy.save}</RollText>
          </PillButton>
        </div>
      </header>

      {problems.length > 0 && (
        <section role="alert" className="flex flex-col gap-3 rounded-xl bg-destructive/10 p-5 text-destructive ring-1 ring-destructive/30">
          <p className="font-display text-lg font-bold">{copy.problemsTitle}</p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </section>
      )}

      <Tabs defaultValue="general" className="gap-10">
        {/* Six tabs don't fit a phone: the row scrolls sideways instead of wrapping. */}
        <TabsList variant="line" className="h-auto w-full justify-start gap-8 overflow-x-auto overflow-y-hidden rounded-none border-b p-0 [scrollbar-width:none]">
          <TabsTrigger value="general" className={tabTriggerClass}>
            {copy.tabs.general}
          </TabsTrigger>
          <TabsTrigger value="intro" className={tabTriggerClass}>
            {copy.tabs.intro}
          </TabsTrigger>
          <TabsTrigger value="theme" className={tabTriggerClass}>
            {copy.tabs.theme}
          </TabsTrigger>
          <TabsTrigger value="questions" className={tabTriggerClass}>
            {copy.tabs.questions}
            <span className="self-start pt-1 font-mono text-sm font-medium text-primary tabular-nums">({state.draft.questions.length})</span>
          </TabsTrigger>
          <TabsTrigger value="sounds" className={tabTriggerClass}>
            {copy.tabs.sounds}
          </TabsTrigger>
          <TabsTrigger value="flow" className={tabTriggerClass}>
            {copy.tabs.flow}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <Reveal onScroll={false} stagger={0.05} items=":scope > * > *">
            <GeneralTab draft={state.draft} isSlugLocked={meta.isSlugLocked} dispatch={dispatch} />
          </Reveal>
        </TabsContent>
        <TabsContent value="intro">
          <CustomizeLayout preview={preview("intro")}>
            <IntroTab intro={intro} colors={theme.colors} onChange={(next) => dispatch({ type: "setCustomization", patch: { intro: next } })} />
          </CustomizeLayout>
        </TabsContent>
        <TabsContent value="theme">
          <CustomizeLayout preview={preview("question")}>
            <ThemeTab theme={theme} onChange={(next) => dispatch({ type: "setCustomization", patch: { theme: next } })} />
          </CustomizeLayout>
        </TabsContent>
        <TabsContent value="questions">
          <Reveal onScroll={false} items=":scope > * > *">
            <QuestionsTab questions={state.draft.questions} settings={settings} dispatch={dispatch} />
          </Reveal>
        </TabsContent>
        <TabsContent value="sounds">
          {/* Sounds change nothing on screen: no preview, just the list. */}
          <div className="max-w-3xl">
            <SoundsTab sounds={settings.sounds} onChange={(sounds) => dispatch({ type: "setCustomization", patch: { settings: { ...settings, sounds } } })} />
          </div>
        </TabsContent>
        <TabsContent value="flow">
          <CustomizeLayout preview={preview("question")}>
            <FlowTab settings={settings} onChange={(next) => dispatch({ type: "setCustomization", patch: { settings: next } })} />
          </CustomizeLayout>
        </TabsContent>
      </Tabs>
    </main>
  );
}
