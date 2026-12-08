"use client";

import { useId, useMemo, useState, type ChangeEvent } from "react";
import { Music, Pause, Play } from "lucide-react";

import { PillButton } from "@/shared/components/brand/button/PillButton";
import { fieldLabelClass, fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { RollText } from "@/shared/components/brand/text/RollText";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";

import { MEDIA_COPY } from "../copy";
import { useAudioEncoder } from "../hooks/useAudioEncoder";
import { useClipPreview } from "../hooks/useClipPreview";
import { useMediaUpload } from "../hooks/useMediaUpload";
import { decodeSong, type DecodedSong } from "../lib/audioBrowser";
import {
  canClip,
  clampClip,
  CLIP_MAX_SECONDS,
  CLIP_MIN_SECONDS,
  computePeaks,
  defaultClip,
  formatClipTime,
  sliceClip,
  SOURCE_MAX_BYTES,
  type ClipRange,
} from "../lib/audioClip";

import { ClipWaveform } from "./ClipWaveform";

const copy = MEDIA_COPY.clip;
const { errors } = MEDIA_COPY;
const PEAK_BUCKETS = 400;
const SONG_ACCEPT = "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac";

interface SecondsInputProps {
  id: string;
  min: number;
  max: number;
  value: number;
  onCommit: (value: number) => void;
}

/**
 * A seconds field that applies its value on blur or Enter, not on every keystroke: clamping while typing would turn
 * "30" into 45 (the "3" is first raised to the 5 s minimum). Keyed by its value, so outside changes reset the draft.
 */
function SecondsInput({ id, min, max, value, onCommit }: SecondsInputProps) {
  const [draft, setDraft] = useState(String(value));
  const commit = () => {
    const parsed = Number(draft.replace(",", "."));
    // Show the current value again; if the commit changes it, the new key remounts this field with the clamped value.
    setDraft(String(value));
    if (draft.trim() !== "" && Number.isFinite(parsed) && parsed !== value) onCommit(parsed);
  };
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      step={0.1}
      min={min}
      max={max}
      className={fieldVariants({ className: "font-mono tabular-nums" })}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        }
      }}
    />
  );
}

export interface PickedClip {
  id: string;
  path: string;
  url: string;
  durationMs: number;
}

interface AudioClipPickerProps {
  onPicked: (clip: PickedClip) => void;
  onCancel?: () => void;
}

/**
 * Pick any song, choose the fragment players will hear (24 s by default, 5–45 s), preview it, and upload only that
 * fragment as an MP3 encoded in the browser. The song itself never leaves the device.
 */
export function AudioClipPicker({ onPicked, onCancel }: AudioClipPickerProps) {
  const inputId = useId();
  const [song, setSong] = useState<DecodedSong | null>(null);
  const [range, setRange] = useState<ClipRange>({ start: 0, length: 24 });
  const [fade, setFade] = useState(true);
  const [isDecoding, setIsDecoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const encoder = useAudioEncoder();
  const uploader = useMediaUpload();
  const preview = useClipPreview(song?.buffer ?? null);

  const peaks = useMemo(() => (song ? computePeaks(song.channels, PEAK_BUCKETS) : []), [song]);
  const isBusy = isDecoding || encoder.isEncoding || uploader.isBusy;

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    if (file.size > SOURCE_MAX_BYTES) return setError(errors.songTooLarge);

    setIsDecoding(true);
    try {
      const decoded = await decodeSong(file);
      if (!canClip(decoded.duration)) {
        setError(errors.songTooShort);
      } else {
        setSong(decoded);
        setRange(defaultClip(decoded.duration));
      }
    } catch {
      setError(errors.songUndecodable);
    } finally {
      setIsDecoding(false);
    }
  };

  const update = (next: Partial<ClipRange>) => {
    if (!song) return;
    preview.stop();
    setRange((current) => clampClip({ ...current, ...next }, song.duration));
  };

  const pickFragment = async () => {
    if (!song) return;
    preview.stop();
    setError(null);
    let mp3: Uint8Array<ArrayBuffer>;
    try {
      mp3 = await encoder.encode(sliceClip(song.channels, song.sampleRate, range, fade), song.sampleRate);
    } catch {
      setError(errors.encodeFailed);
      return;
    }
    const durationMs = Math.round(range.length * 1000);
    const result = await uploader.upload({ kind: "audio", file: new File([mp3], "fragmento.mp3", { type: "audio/mpeg" }), durationMs });
    if (result.ok) onPicked({ id: result.media.id, path: result.media.path, url: result.media.url, durationMs });
  };

  const shownError = error ?? uploader.error;
  const end = range.start + range.length;

  return (
    <div className="flex flex-col gap-5 rounded-lg bg-background p-4 ring-1 ring-border sm:p-6">
      <div className="flex flex-col gap-2">
        <PillButton asChild variant={song ? "outline" : "accent"} className="w-full sm:w-fit" aria-disabled={isBusy || undefined}>
          <label htmlFor={inputId}>
            <Music aria-hidden="true" />
            <RollText>{song ? copy.otherSong : copy.chooseSong}</RollText>
          </label>
        </PillButton>
        <input id={inputId} type="file" accept={SONG_ACCEPT} className="sr-only" disabled={isBusy} onChange={onFile} />
        {!song && <p className="text-sm text-muted-foreground">{copy.songHint}</p>}
      </div>

      {isDecoding && (
        <p role="status" className="text-sm text-muted-foreground">
          {copy.decoding}
        </p>
      )}

      {song && (
        <>
          <ClipWaveform peaks={peaks} duration={song.duration} range={range} onStartChange={(start) => update({ start })} />
          <p className="font-mono text-sm text-muted-foreground tabular-nums">
            {copy.summary(formatClipTime(range.start), formatClipTime(end), range.length.toFixed(1))}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${inputId}-start`} className={fieldLabelClass}>
                {copy.start}
              </Label>
              <SecondsInput
                key={`start-${range.start}`}
                id={`${inputId}-start`}
                min={0}
                max={Math.max(0, song.duration - range.length)}
                value={range.start}
                onCommit={(start) => update({ start })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${inputId}-length`} className={fieldLabelClass}>
                {copy.length}
              </Label>
              <SecondsInput
                key={`length-${range.length}`}
                id={`${inputId}-length`}
                min={CLIP_MIN_SECONDS}
                max={CLIP_MAX_SECONDS}
                value={range.length}
                onCommit={(length) => update({ length })}
              />
            </div>
          </div>
          <input
            type="range"
            aria-label={copy.lengthSlider}
            min={CLIP_MIN_SECONDS}
            max={Math.min(CLIP_MAX_SECONDS, Math.floor(song.duration))}
            step={0.5}
            value={range.length}
            className="h-11 w-full cursor-pointer accent-primary"
            onChange={(event) => update({ length: event.target.valueAsNumber })}
          />

          <div className="flex items-center gap-3">
            <Switch id={`${inputId}-fade`} checked={fade} onCheckedChange={setFade} />
            <Label htmlFor={`${inputId}-fade`}>{copy.fade}</Label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <PillButton type="button" variant="outline" disabled={isBusy} onClick={() => (preview.isPlaying ? preview.stop() : preview.play(range, fade))}>
              {preview.isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              <RollText>{preview.isPlaying ? copy.stop : copy.play}</RollText>
            </PillButton>
            <PillButton type="button" disabled={isBusy} onClick={pickFragment}>
              <RollText>{copy.use}</RollText>
            </PillButton>
            {onCancel && (
              <PillButton type="button" variant="ghost" disabled={isBusy} onClick={onCancel}>
                <RollText>{copy.cancel}</RollText>
              </PillButton>
            )}
          </div>
        </>
      )}

      {!song && onCancel && (
        <PillButton type="button" variant="ghost" className="w-full sm:w-fit" disabled={isBusy} onClick={onCancel}>
          <RollText>{copy.cancel}</RollText>
        </PillButton>
      )}

      {(encoder.isEncoding || uploader.status === "uploading") && (
        <div role="status" className="flex flex-col gap-2">
          <p className="text-sm">{encoder.isEncoding ? copy.encoding(Math.round((encoder.progress ?? 0) * 100)) : copy.uploading}</p>
          <progress className="h-2 w-full accent-primary" max={1} value={encoder.isEncoding ? (encoder.progress ?? 0) : undefined} />
        </div>
      )}

      {shownError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {shownError}
        </p>
      )}
    </div>
  );
}
