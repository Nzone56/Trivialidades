"use client";

import { useId, useRef } from "react";
import { ChevronDown, Play, Upload } from "lucide-react";
import { toast } from "sonner";

import { useMediaUpload } from "@/features/media/hooks/useMediaUpload";
import { decodeSong } from "@/features/media/lib/audioBrowser";
import { PillButton } from "@/shared/components/brand/button/PillButton";
import { fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { RollText } from "@/shared/components/brand/text/RollText";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../../copy";
import { playSound } from "../../../lib/soundBrowser";
import { BUILTIN_SOUND_IDS, SOUND_KEYS, type BuiltinSoundId, type SoundKey, type SoundSetting, type Sounds } from "../../../types/customization";

import { RangeField, Section, ToggleRow } from "./fields";

const copy = TRIVIA_COPY.builder.sounds;
const UPLOADED = "upload";

interface SoundRowProps {
  soundKey: SoundKey;
  setting: SoundSetting;
  onChange: (setting: SoundSetting) => void;
}

function SoundRow({ soundKey, setting, onChange }: SoundRowProps) {
  const name = copy.names[soundKey];
  const selectId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const { upload, isBusy } = useMediaUpload();
  const edit = (patch: Partial<SoundSetting>) => onChange({ ...setting, ...patch });
  const hint = copy.hints[soundKey];

  const onFile = async (file: File) => {
    let durationMs: number;
    try {
      durationMs = Math.round((await decodeSong(file)).duration * 1000);
    } catch {
      toast.error(copy.unreadable);
      return;
    }
    const result = await upload({ kind: "sound", file, durationMs });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    edit({ enabled: true, source: { kind: "upload", path: result.media.path } });
    toast.success(copy.uploadedToast);
  };

  return (
    <li className="flex flex-col gap-4 rounded-lg bg-card p-4 ring-1 ring-border sm:p-5">
      <ToggleRow label={name} hint={hint || undefined} checked={setting.enabled} onChange={(enabled) => edit({ enabled })} />
      {setting.enabled && (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label htmlFor={selectId} className="sr-only">
              {copy.source(name)}
            </label>
            <div className="relative min-w-0 sm:flex-1">
              <select
                id={selectId}
                className={cn(fieldVariants(), "w-full min-w-0 cursor-pointer appearance-none border bg-background pr-10")}
                value={setting.source.kind === "builtin" ? setting.source.id : UPLOADED}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value !== UPLOADED) edit({ source: { kind: "builtin", id: value as BuiltinSoundId } });
                }}
              >
                {BUILTIN_SOUND_IDS.map((id) => (
                  <option key={id} value={id}>
                    {copy.builtinNames[id]}
                  </option>
                ))}
                {setting.source.kind === "upload" && <option value={UPLOADED}>{copy.uploaded}</option>}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <div className="flex gap-2">
              <PillButton type="button" variant="paper" size="icon" aria-label={copy.play(name)} onClick={() => playSound(setting.source, setting.volume)}>
                <Play aria-hidden="true" />
              </PillButton>
              <PillButton type="button" variant="outline" className="flex-1 sm:flex-none" disabled={isBusy} onClick={() => fileInput.current?.click()}>
                <Upload aria-hidden="true" />
                <RollText>{isBusy ? copy.uploading : copy.upload}</RollText>
              </PillButton>
              <input
                ref={fileInput}
                type="file"
                accept="audio/mpeg,.mp3"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void onFile(file);
                }}
              />
            </div>
          </div>
          <RangeField
            label={copy.volumeLabel}
            ariaLabel={copy.volume(name)}
            min={0}
            max={1}
            step={0.05}
            value={setting.volume}
            format={(volume) => `${Math.round(volume * 100)} %`}
            onChange={(volume) => edit({ volume })}
          />
        </>
      )}
    </li>
  );
}

interface SoundsTabProps {
  sounds: Sounds;
  onChange: (sounds: Sounds) => void;
}

export function SoundsTab({ sounds, onChange }: SoundsTabProps) {
  return (
    <Section title={TRIVIA_COPY.builder.tabs.sounds} hint={copy.intro}>
      <ul className="flex flex-col gap-3">
        {SOUND_KEYS.map((key) => (
          <SoundRow key={key} soundKey={key} setting={sounds[key]} onChange={(setting) => onChange({ ...sounds, [key]: setting })} />
        ))}
      </ul>
    </Section>
  );
}
