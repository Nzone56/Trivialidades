"use client";

import { useState } from "react";
import { Music, Trash2 } from "lucide-react";

import { AudioClipPicker } from "@/features/media/components/AudioClipPicker";
import { ImageField } from "@/features/media/components/ImageField";
import { mediaUrl } from "@/features/media/lib/paths";
import { PillButton } from "@/shared/components/brand/button/PillButton";
import { fieldLabelClass } from "@/shared/components/brand/field/fieldVariants";
import { RollText } from "@/shared/components/brand/text/RollText";

import { TRIVIA_COPY } from "../../../copy";
import {
  INTRO_ENTRANCES,
  INTRO_LAYOUTS,
  INTRO_MAX_IMAGES,
  INTRO_MAX_SECONDS,
  INTRO_MIN_SECONDS,
  INTRO_SUBTITLE_MAX,
  INTRO_TITLE_MAX,
  type Intro,
  type Theme,
} from "../../../types/customization";

import { BackgroundField } from "./BackgroundField";
import { ChoiceGroup, NumberField, Section, TextField, ToggleRow } from "./fields";

const copy = TRIVIA_COPY.builder.intro;
const builder = TRIVIA_COPY.builder;
const PRESET_DURATIONS = [30, 60] as const;
type DurationChoice = "30" | "60" | "custom";

interface IntroTabProps {
  intro: Intro;
  colors: Theme["colors"];
  onChange: (intro: Intro) => void;
}

export function IntroTab({ intro, colors, onChange }: IntroTabProps) {
  const edit = (patch: Partial<Intro>) => onChange({ ...intro, ...patch });
  const [isCustomDuration, setIsCustomDuration] = useState(!PRESET_DURATIONS.some((seconds) => seconds === intro.durationSeconds));
  const [isPickingMusic, setIsPickingMusic] = useState(false);
  const durationChoice: DurationChoice = isCustomDuration ? "custom" : (String(intro.durationSeconds) as DurationChoice);

  return (
    <div className="flex flex-col gap-12">
      <Section title={copy.enabled}>
        <ToggleRow label={copy.enabled} hint={copy.enabledHint} checked={intro.enabled} onChange={(enabled) => edit({ enabled })} />
      </Section>

      {intro.enabled && (
        <>
          <Section title={copy.duration}>
            <ChoiceGroup
              legend={copy.duration}
              hideLegend
              options={[
                ...PRESET_DURATIONS.map((seconds) => ({ value: String(seconds) as DurationChoice, label: builder.seconds(seconds) })),
                { value: "custom", label: builder.custom },
              ]}
              value={durationChoice}
              onChange={(choice) => {
                setIsCustomDuration(choice === "custom");
                if (choice !== "custom") edit({ durationSeconds: Number(choice) });
              }}
            />
            {isCustomDuration && (
              <NumberField
                label={copy.customDuration}
                min={INTRO_MIN_SECONDS}
                max={INTRO_MAX_SECONDS}
                value={intro.durationSeconds}
                suffix={`${INTRO_MIN_SECONDS}–${INTRO_MAX_SECONDS} s`}
                onChange={(durationSeconds) => edit({ durationSeconds })}
              />
            )}
            <ToggleRow label={copy.skippable} checked={intro.skippable} onChange={(skippable) => edit({ skippable })} />
          </Section>

          <Section title={copy.title}>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <TextField label={copy.title} value={intro.title} maxLength={INTRO_TITLE_MAX} onChange={(title) => edit({ title })} />
              <TextField label={copy.subtitle} value={intro.subtitle} maxLength={INTRO_SUBTITLE_MAX} onChange={(subtitle) => edit({ subtitle })} />
            </div>
            <ChoiceGroup
              legend={copy.entrance}
              options={INTRO_ENTRANCES.map((entrance) => ({ value: entrance, label: copy.entrances[entrance] }))}
              value={intro.entrance}
              onChange={(entrance) => edit({ entrance })}
            />
          </Section>

          <Section title={copy.images} hint={copy.imagesHint(INTRO_MAX_IMAGES)}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {intro.images.map((path, index) => (
                <li key={path}>
                  <ImageField
                    label={copy.imageLabel(index + 1)}
                    value={path}
                    onChange={(next) =>
                      edit({ images: next ? intro.images.map((current, at) => (at === index ? next : current)) : intro.images.filter((_, at) => at !== index) })
                    }
                  />
                </li>
              ))}
              {intro.images.length < INTRO_MAX_IMAGES && (
                <li>
                  {/* An empty slot: picking a file appends it. Keyed by count so it resets after each pick. */}
                  <ImageField key={intro.images.length} label={copy.addImage} value={null} onChange={(next) => next && edit({ images: [...intro.images, next] })} />
                </li>
              )}
            </ul>
            {intro.images.length > 1 && (
              <ChoiceGroup
                legend={copy.imageLayout}
                options={INTRO_LAYOUTS.map((layout) => ({ value: layout, label: copy.imageLayouts[layout] }))}
                value={intro.imageLayout}
                onChange={(imageLayout) => edit({ imageLayout })}
              />
            )}
          </Section>

          <Section title={copy.music}>
            {intro.music && !isPickingMusic && (
              <div className="flex flex-col gap-2">
                <audio controls preload="none" src={mediaUrl(intro.music.path)} className="h-11 w-full" aria-label={copy.music} />
                <span className="font-mono text-sm text-muted-foreground tabular-nums">{(intro.music.durationMs / 1000).toFixed(1)} s</span>
              </div>
            )}
            {!intro.music && !isPickingMusic && <p className={fieldLabelClass}>{copy.noMusic}</p>}
            {!isPickingMusic && (
              <div className="flex flex-wrap gap-2">
                <PillButton type="button" variant="outline" onClick={() => setIsPickingMusic(true)}>
                  <Music aria-hidden="true" />
                  <RollText>{intro.music ? builder.questions.changeAudio : builder.questions.pickAudio}</RollText>
                </PillButton>
                {intro.music && (
                  <PillButton type="button" variant="danger-ghost" onClick={() => edit({ music: null })}>
                    <Trash2 aria-hidden="true" />
                    <RollText>{copy.removeMusic}</RollText>
                  </PillButton>
                )}
              </div>
            )}
            {isPickingMusic && (
              <AudioClipPicker
                onPicked={(clip) => {
                  edit({ music: { path: clip.path, durationMs: clip.durationMs } });
                  setIsPickingMusic(false);
                }}
                onCancel={() => setIsPickingMusic(false)}
              />
            )}
          </Section>

          <Section title={copy.background}>
            <BackgroundField legend={copy.background} value={intro.background} colors={colors} onChange={(background) => edit({ background })} />
          </Section>
        </>
      )}
    </div>
  );
}
