"use client";

import { useState, type Dispatch } from "react";
import { Plus, X } from "lucide-react";

import { AudioClipPicker } from "@/features/media/components/AudioClipPicker";
import { ImageField } from "@/features/media/components/ImageField";
import { mediaUrl } from "@/features/media/lib/paths";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

import { TRIVIA_COPY } from "../../copy";
import { createOption, type BuilderAction } from "../../lib/builderReducer";
import { MAX_OPTIONS, MIN_OPTIONS, OPTION_LABEL_MAX, PROMPT_MAX, type QuestionDraft } from "../../types/trivia";

const copy = TRIVIA_COPY.builder.questions;
const newId = () => crypto.randomUUID();

interface QuestionEditorProps {
  question: QuestionDraft;
  number: number;
  dispatch: Dispatch<BuilderAction>;
}

/** Prompt, image, audio clip, and 2–6 options with the correct one marked. */
export function QuestionEditor({ question, number, dispatch }: QuestionEditorProps) {
  const [isPickingAudio, setIsPickingAudio] = useState(false);
  const fieldId = (name: string) => `q-${question.id}-${name}`;
  const questionId = question.id;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor={fieldId("prompt")}>{copy.prompt}</Label>
        <Textarea
          id={fieldId("prompt")}
          rows={2}
          maxLength={PROMPT_MAX}
          placeholder={copy.promptPlaceholder}
          value={question.prompt}
          onChange={(event) => dispatch({ type: "setQuestion", questionId, field: "prompt", value: event.target.value })}
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{copy.image}</span>
        <ImageField
          label={copy.imageLabel(number)}
          value={question.imagePath}
          onChange={(path) => dispatch({ type: "setQuestion", questionId, field: "imagePath", value: path })}
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{copy.audio}</span>
        {question.audioPath && !isPickingAudio && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {/* A clip, not a song: players hear the same fragment. */}
            <audio controls preload="none" src={mediaUrl(question.audioPath)} className="h-11 w-full sm:flex-1" aria-label={`${copy.audio} ${number}`} />
            <span className="text-sm text-muted-foreground tabular-nums">{((question.audioDurationMs ?? 0) / 1000).toFixed(1)} s</span>
          </div>
        )}
        {!question.audioPath && !isPickingAudio && <p className="text-sm text-muted-foreground">{copy.noAudio}</p>}
        {isPickingAudio ? (
          <AudioClipPicker
            onPicked={(clip) => {
              dispatch({ type: "setAudio", questionId, audio: { path: clip.path, durationMs: clip.durationMs } });
              setIsPickingAudio(false);
            }}
            onCancel={() => setIsPickingAudio(false)}
          />
        ) : (
          <Button type="button" variant="outline" className="h-11 w-full sm:w-fit" onClick={() => setIsPickingAudio(true)}>
            {question.audioPath ? copy.changeAudio : copy.pickAudio}
          </Button>
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">
          {copy.options} · <span className="font-normal text-muted-foreground">{copy.correctLegend}</span>
        </legend>
        <ul className="flex flex-col gap-2">
          {question.options.map((option, index) => {
            const optionNumber = index + 1;
            const isCorrect = question.correctOptionId === option.id;
            return (
              <li key={option.id} className="flex items-center gap-2 rounded-lg border p-1.5 has-checked:border-primary has-checked:bg-muted">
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
                  className="h-11 min-w-0 flex-1"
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
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label={copy.removeOption(optionNumber)}
                  disabled={question.options.length <= MIN_OPTIONS}
                  onClick={() => dispatch({ type: "removeOption", questionId, optionId: option.id })}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          variant="ghost"
          className="h-11 w-full sm:w-fit"
          disabled={question.options.length >= MAX_OPTIONS}
          onClick={() => dispatch({ type: "addOption", questionId, option: createOption(newId) })}
        >
          <Plus aria-hidden="true" />
          {copy.addOption}
        </Button>
      </fieldset>
    </div>
  );
}
