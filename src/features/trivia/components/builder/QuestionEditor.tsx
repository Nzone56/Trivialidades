"use client";

import { useState, type Dispatch } from "react";
import { Music, Plus, X } from "lucide-react";

import { AudioClipPicker } from "@/features/media/components/AudioClipPicker";
import { ImageField } from "@/features/media/components/ImageField";
import { mediaUrl } from "@/features/media/lib/paths";
import { PillButton } from "@/shared/components/brand/button/PillButton";
import { fieldLabelClass, fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { RollText } from "@/shared/components/brand/text/RollText";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../copy";
import { createOption, type BuilderAction } from "../../lib/builderReducer";
import type { Settings } from "../../types/customization";
import { MAX_OPTIONS, MIN_OPTIONS, OPTION_LABEL_MAX, PROMPT_MAX, type QuestionDraft } from "../../types/trivia";

import { QuestionOverrides } from "./QuestionOverrides";

const copy = TRIVIA_COPY.builder.questions;
const newId = () => crypto.randomUUID();

interface QuestionEditorProps {
  question: QuestionDraft;
  number: number;
  /** The trivia's defaults, shown next to this question's overrides. */
  settings: Settings;
  dispatch: Dispatch<BuilderAction>;
}

/** Prompt, image, audio clip, and 2–6 options with the correct one marked. */
export function QuestionEditor({ question, number, settings, dispatch }: QuestionEditorProps) {
  const [isPickingAudio, setIsPickingAudio] = useState(false);
  const fieldId = (name: string) => `q-${question.id}-${name}`;
  const questionId = question.id;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Label htmlFor={fieldId("prompt")} className={fieldLabelClass}>
          {copy.prompt}
        </Label>
        <Textarea
          id={fieldId("prompt")}
          rows={2}
          maxLength={PROMPT_MAX}
          placeholder={copy.promptPlaceholder}
          className={cn(fieldVariants({ size: "area" }), "font-display text-lg font-semibold tracking-tight md:text-xl")}
          value={question.prompt}
          onChange={(event) => dispatch({ type: "setQuestion", questionId, field: "prompt", value: event.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className={fieldLabelClass}>{copy.image}</span>
          <ImageField
            label={copy.imageLabel(number)}
            value={question.imagePath}
            onChange={(path) => dispatch({ type: "setQuestion", questionId, field: "imagePath", value: path })}
          />
        </div>

        <div className="flex flex-col gap-3">
          <span className={fieldLabelClass}>{copy.audio}</span>
          {question.audioPath && !isPickingAudio && (
            <div className="flex flex-col gap-2">
              {/* A clip, not a song: players hear the same fragment. */}
              <audio controls preload="none" src={mediaUrl(question.audioPath)} className="h-11 w-full" aria-label={`${copy.audio} ${number}`} />
              <span className="font-mono text-sm text-muted-foreground tabular-nums">{((question.audioDurationMs ?? 0) / 1000).toFixed(1)} s</span>
            </div>
          )}
          {!question.audioPath && !isPickingAudio && <p className="text-sm text-muted-foreground">{copy.noAudio}</p>}
          {!isPickingAudio && (
            <PillButton type="button" variant="outline" className="w-full sm:w-fit" onClick={() => setIsPickingAudio(true)}>
              <Music aria-hidden="true" />
              <RollText>{question.audioPath ? copy.changeAudio : copy.pickAudio}</RollText>
            </PillButton>
          )}
        </div>
      </div>

      {isPickingAudio && (
        <AudioClipPicker
          onPicked={(clip) => {
            dispatch({ type: "setAudio", questionId, audio: { path: clip.path, durationMs: clip.durationMs } });
            setIsPickingAudio(false);
          }}
          onCancel={() => setIsPickingAudio(false)}
        />
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className={cn(fieldLabelClass, "mb-3")}>
          {copy.options} · <span className="font-normal">{copy.correctLegend}</span>
        </legend>
        <ul className="flex flex-col gap-2">
          {question.options.map((option, index) => {
            const optionNumber = index + 1;
            const isCorrect = question.correctOptionId === option.id;
            return (
              <li
                key={option.id}
                className="flex items-center gap-2 rounded-lg bg-background p-1.5 ring-1 ring-border transition-[box-shadow,background-color] duration-300 ease-spring has-checked:bg-primary/8 has-checked:ring-primary"
              >
                <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-muted">
                  <input
                    type="radio"
                    name={fieldId("correct")}
                    className="size-5 cursor-pointer accent-primary"
                    aria-label={copy.markCorrect(optionNumber)}
                    checked={isCorrect}
                    onChange={() => dispatch({ type: "setCorrect", questionId, optionId: option.id })}
                  />
                </label>
                <Input
                  className="h-11 min-w-0 flex-1 rounded-md border-transparent bg-transparent px-3 text-base shadow-none hover:border-border focus-visible:border-primary focus-visible:ring-primary/25 md:text-base dark:bg-transparent"
                  maxLength={OPTION_LABEL_MAX}
                  aria-label={copy.optionLabel(optionNumber)}
                  placeholder={copy.optionPlaceholder(optionNumber)}
                  value={option.label}
                  onChange={(event) => dispatch({ type: "setOption", questionId, optionId: option.id, field: "label", value: event.target.value })}
                />
                <ImageField
                  variant="compact"
                  label={copy.optionImage(optionNumber)}
                  value={option.imagePath}
                  onChange={(path) => dispatch({ type: "setOption", questionId, optionId: option.id, field: "imagePath", value: path })}
                />
                <PillButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  aria-label={copy.removeOption(optionNumber)}
                  disabled={question.options.length <= MIN_OPTIONS}
                  onClick={() => dispatch({ type: "removeOption", questionId, optionId: option.id })}
                >
                  <X aria-hidden="true" />
                </PillButton>
              </li>
            );
          })}
        </ul>
        <PillButton
          type="button"
          variant="ghost"
          className="w-full sm:w-fit"
          disabled={question.options.length >= MAX_OPTIONS}
          onClick={() => dispatch({ type: "addOption", questionId, option: createOption(newId) })}
        >
          <Plus aria-hidden="true" />
          <RollText>{copy.addOption}</RollText>
        </PillButton>
      </fieldset>

      <QuestionOverrides question={question} settings={settings} dispatch={dispatch} />
    </div>
  );
}
