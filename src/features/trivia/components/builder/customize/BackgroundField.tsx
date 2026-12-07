"use client";

import { useState } from "react";

import { ImageField } from "@/features/media/components/ImageField";
import { fieldLabelClass } from "@/shared/components/brand/field/fieldVariants";

import { TRIVIA_COPY } from "../../../copy";
import { defaultBackground } from "../../../lib/customization";
import { BACKGROUND_KINDS, PATTERNS, type Background, type BackgroundKind, type Theme } from "../../../types/customization";

import { ChoiceGroup, ColorField, RangeField, ToggleRow } from "./fields";

const copy = TRIVIA_COPY.builder.background;

interface BackgroundFieldProps {
  legend: string;
  value: Background;
  /** The theme's colors, to start a new gradient or pattern from. */
  colors: Theme["colors"];
  onChange: (value: Background) => void;
}

/** A screen background: solid (the theme's color), gradient, image with an overlay, or a pattern. */
export function BackgroundField({ legend, value, colors, onChange }: BackgroundFieldProps) {
  // "image" stays picked while the admin chooses the file; the background changes once there is one.
  const [pickedKind, setPickedKind] = useState<BackgroundKind>(value.kind);
  const kind = value.kind === "image" ? "image" : pickedKind;

  const pick = (next: BackgroundKind) => {
    setPickedKind(next);
    if (next !== "image" && next !== value.kind) onChange(defaultBackground(next, colors));
  };

  return (
    <div className="flex flex-col gap-6">
      <ChoiceGroup legend={legend} options={BACKGROUND_KINDS.map((option) => ({ value: option, label: copy.kinds[option] }))} value={kind} onChange={pick} />

      {value.kind === "gradient" && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <ColorField label={copy.from} value={value.from} onChange={(from) => onChange({ ...value, from })} />
          <ColorField label={copy.to} value={value.to} onChange={(to) => onChange({ ...value, to })} />
          <RangeField
            label={copy.angle}
            min={0}
            max={360}
            step={5}
            value={value.angle}
            format={(angle) => `${angle}°`}
            onChange={(angle) => onChange({ ...value, angle })}
          />
        </div>
      )}

      {kind === "image" && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className={fieldLabelClass}>{copy.image}</span>
            <ImageField
              label={copy.image}
              variant="compact"
              value={value.kind === "image" ? value.imagePath : null}
              onChange={(imagePath) => {
                if (imagePath) {
                  onChange(value.kind === "image" ? { ...value, imagePath } : { kind: "image", imagePath, overlayColor: colors.background, overlayOpacity: 0.55 });
                } else {
                  setPickedKind("solid");
                  onChange({ kind: "solid" });
                }
              }}
            />
          </div>
          {value.kind === "image" && (
            <div className="flex flex-col gap-6">
              <ColorField label={copy.overlayColor} value={value.overlayColor} onChange={(overlayColor) => onChange({ ...value, overlayColor })} />
              <RangeField
                label={copy.overlayOpacity}
                min={0}
                max={1}
                step={0.05}
                value={value.overlayOpacity}
                format={(opacity) => `${Math.round(opacity * 100)} %`}
                onChange={(overlayOpacity) => onChange({ ...value, overlayOpacity })}
              />
            </div>
          )}
        </div>
      )}

      {value.kind === "pattern" && (
        <div className="flex flex-col gap-6">
          <ChoiceGroup
            legend={copy.pattern}
            options={PATTERNS.map((pattern) => ({ value: pattern, label: copy.patterns[pattern] }))}
            value={value.pattern}
            onChange={(pattern) => onChange({ ...value, pattern })}
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:items-end">
            <ColorField label={copy.patternColor} value={value.color} onChange={(color) => onChange({ ...value, color })} />
            <ToggleRow label={copy.animated} checked={value.animated} onChange={(animated) => onChange({ ...value, animated })} />
          </div>
        </div>
      )}
    </div>
  );
}
