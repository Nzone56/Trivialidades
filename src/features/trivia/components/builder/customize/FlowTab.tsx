"use client";

import { ImageField } from "@/features/media/components/ImageField";
import { fieldLabelClass } from "@/shared/components/brand/field/fieldVariants";

import { TRIVIA_COPY } from "../../../copy";
import {
  OUTRO_MESSAGE_MAX,
  POINTS_MAX,
  POINTS_MIN,
  REVEAL_MODES,
  TIMER_MAX,
  TIMER_MIN,
  TRANSITION_SPEEDS,
  TRANSITIONS,
  type Settings,
} from "../../../types/customization";

import { ChoiceGroup, NumberField, RangeField, Section, TextField, ToggleRow } from "./fields";

const copy = TRIVIA_COPY.builder.flow;

interface FlowTabProps {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

export function FlowTab({ settings, onChange }: FlowTabProps) {
  const edit = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const editOutro = (patch: Partial<Settings["outro"]>) => edit({ outro: { ...settings.outro, ...patch } });

  return (
    <div className="flex flex-col gap-12">
      <Section title={copy.game}>
        <RangeField
          label={copy.timer}
          min={TIMER_MIN}
          max={TIMER_MAX}
          value={settings.timerSeconds}
          format={TRIVIA_COPY.builder.seconds}
          onChange={(timerSeconds) => edit({ timerSeconds })}
        />
        <NumberField label={copy.points} min={POINTS_MIN} max={POINTS_MAX} value={settings.points} onChange={(points) => edit({ points })} />
        <div className="flex flex-col gap-2">
          <ToggleRow label={copy.speedBonus} hint={copy.speedBonusHint} checked={settings.speedBonus} onChange={(speedBonus) => edit({ speedBonus })} />
          <ToggleRow label={copy.shuffleQuestions} checked={settings.shuffleQuestions} onChange={(shuffleQuestions) => edit({ shuffleQuestions })} />
          <ToggleRow label={copy.shuffleOptions} checked={settings.shuffleOptions} onChange={(shuffleOptions) => edit({ shuffleOptions })} />
          <ToggleRow label={copy.countdown} checked={settings.countdown} onChange={(countdown) => edit({ countdown })} />
        </div>
        <ChoiceGroup
          legend={copy.reveal}
          options={REVEAL_MODES.map((mode) => ({ value: mode, label: copy.revealModes[mode] }))}
          value={settings.revealMode}
          onChange={(revealMode) => edit({ revealMode })}
        />
      </Section>

      <Section title={copy.transitions}>
        <ChoiceGroup
          legend={copy.transition}
          options={TRANSITIONS.map((transition) => ({ value: transition, label: copy.transitionNames[transition] }))}
          value={settings.transition}
          onChange={(transition) => edit({ transition })}
        />
        {settings.transition !== "none" && (
          <ChoiceGroup
            legend={copy.speed}
            options={TRANSITION_SPEEDS.map((speed) => ({ value: speed, label: copy.speeds[speed] }))}
            value={settings.transitionSpeed}
            onChange={(transitionSpeed) => edit({ transitionSpeed })}
          />
        )}
      </Section>

      <Section title={copy.outro}>
        <TextField label={copy.outroMessage} value={settings.outro.message} maxLength={OUTRO_MESSAGE_MAX} onChange={(message) => editOutro({ message })} />
        <div className="flex flex-col gap-2 sm:max-w-xs">
          <span className={fieldLabelClass}>{copy.outroImage}</span>
          <ImageField label={copy.outroImage} value={settings.outro.imagePath} onChange={(imagePath) => editOutro({ imagePath })} />
        </div>
        <ToggleRow label={copy.confetti} checked={settings.outro.confetti} onChange={(confetti) => editOutro({ confetti })} />
      </Section>
    </div>
  );
}
