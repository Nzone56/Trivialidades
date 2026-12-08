"use client";

import type { Dispatch } from "react";

import { fieldLabelClass } from "@/shared/components/brand/field/fieldVariants";

import { TRIVIA_COPY } from "../../copy";
import type { BuilderAction, QuestionSettingsPatch } from "../../lib/builderReducer";
import { OPTIONS_DELAY_MAX, POINTS_MAX, POINTS_MIN, TIMER_MAX, TIMER_MIN, type Settings } from "../../types/customization";
import type { QuestionDraft } from "../../types/trivia";

import { NumberField, RangeField, ToggleRow } from "./customize/fields";

const copy = TRIVIA_COPY.builder.overrides;
const seconds = TRIVIA_COPY.builder.seconds;

interface QuestionOverridesProps {
  question: QuestionDraft;
  settings: Settings;
  dispatch: Dispatch<BuilderAction>;
}

/** A question's own timer, points and audio behavior. Timer and points follow the trivia's until changed here. */
export function QuestionOverrides({ question, settings, dispatch }: QuestionOverridesProps) {
  const set = (patch: QuestionSettingsPatch) => dispatch({ type: "setQuestionSettings", questionId: question.id, patch });
  const audio = question.audio;

  return (
    <section className="flex flex-col gap-6 rounded-lg bg-background p-4 ring-1 ring-border sm:p-5">
      <h3 className={fieldLabelClass}>{copy.title}</h3>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <ToggleRow
            label={copy.timerDefault(seconds(settings.timerSeconds))}
            checked={question.timerSeconds === null}
            onChange={(useDefault) => set({ timerSeconds: useDefault ? null : settings.timerSeconds })}
          />
          {question.timerSeconds !== null && (
            <RangeField
              label={copy.timer}
              min={TIMER_MIN}
              max={TIMER_MAX}
              value={question.timerSeconds}
              format={seconds}
              onChange={(timerSeconds) => set({ timerSeconds })}
            />
          )}
        </div>
        <div className="flex flex-col gap-3">
          <ToggleRow
            label={copy.pointsDefault(String(settings.points))}
            checked={question.points === null}
            onChange={(useDefault) => set({ points: useDefault ? null : settings.points })}
          />
          {question.points !== null && (
            <NumberField label={copy.points} min={POINTS_MIN} max={POINTS_MAX} value={question.points} onChange={(points) => set({ points })} />
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <ToggleRow label={copy.autoplay} checked={audio.autoplay} onChange={(autoplay) => set({ audio: { ...audio, autoplay } })} />
        <ToggleRow label={copy.allowReplay} checked={audio.allowReplay} onChange={(allowReplay) => set({ audio: { ...audio, allowReplay } })} />
      </div>
      <RangeField
        label={copy.optionsDelay}
        min={0}
        max={OPTIONS_DELAY_MAX}
        value={audio.optionsDelaySeconds}
        format={copy.optionsDelayValue}
        onChange={(optionsDelaySeconds) => set({ audio: { ...audio, optionsDelaySeconds } })}
      />
    </section>
  );
}
