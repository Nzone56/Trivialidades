"use client";

import { TriangleAlert } from "lucide-react";

import { TRIVIA_COPY } from "../../../copy";
import { contrastWarnings } from "../../../lib/contrast";
import { perPositionColors } from "../../../lib/customization";
import { FONT_META, fontFamily } from "../../../lib/fonts";
import { applyPreset, editTheme, PRESETS } from "../../../lib/presets";
import { ANSWER_LAYOUTS, FONT_IDS, OPTION_LABELS, PRESET_IDS, RADIUS_MAX, type Theme } from "../../../types/customization";

import { BackgroundField } from "./BackgroundField";
import { ChoiceGroup, ColorField, RangeField, Section } from "./fields";

const copy = TRIVIA_COPY.builder.theme;
const COLOR_KEYS = Object.keys(copy.colorNames) as (keyof Theme["colors"])[];

interface ThemeTabProps {
  theme: Theme;
  onChange: (theme: Theme) => void;
}

function Swatches({ colors }: { colors: string[] }) {
  return (
    <span aria-hidden="true" className="flex -space-x-1.5">
      {colors.map((color, index) => (
        <span key={index} className="size-4 rounded-full ring-2 ring-background" style={{ backgroundColor: color }} />
      ))}
    </span>
  );
}

export function ThemeTab({ theme, onChange }: ThemeTabProps) {
  const edit = (patch: Partial<Omit<Theme, "preset">>) => onChange(editTheme(theme, patch));
  const warnings = contrastWarnings(theme);
  const fontOptions = FONT_IDS.map((id) => ({ value: id, label: FONT_META[id].label, labelStyle: { fontFamily: fontFamily(id) } }));

  return (
    <div className="flex flex-col gap-12">
      <Section title={copy.presets} hint={copy.presetHint}>
        <ChoiceGroup
          legend={copy.presets}
          hideLegend
          options={[
            ...PRESET_IDS.map((id) => ({
              value: id,
              label: copy.presetNames[id],
              adornment: <Swatches colors={[PRESETS[id].colors.background, PRESETS[id].colors.accent, PRESETS[id].colors.text]} />,
            })),
            ...(theme.preset === "custom" ? [{ value: "custom" as const, label: copy.custom }] : []),
          ]}
          value={theme.preset}
          onChange={(id) => {
            if (id !== "custom") onChange(applyPreset(id));
          }}
        />
      </Section>

      {warnings.length > 0 && (
        <div role="status" className="flex gap-3 rounded-lg bg-warning/10 p-4 text-sm ring-1 ring-warning/40">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="flex flex-col gap-2">
            <p className="font-semibold text-warning">{copy.contrastTitle}</p>
            <ul className="flex flex-col gap-1">
              {warnings.map((warning) => (
                <li key={warning.pair}>
                  {copy.contrastPairs[warning.pair]}: <span className="font-mono tabular-nums">{copy.contrastRatio(warning.ratio, warning.min)}</span>
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground">{copy.contrastHint}</p>
          </div>
        </div>
      )}

      <Section title={copy.fonts}>
        <ChoiceGroup legend={copy.headingFont} options={fontOptions} value={theme.headingFont} onChange={(headingFont) => edit({ headingFont })} />
        <ChoiceGroup legend={copy.bodyFont} options={fontOptions} value={theme.bodyFont} onChange={(bodyFont) => edit({ bodyFont })} />
      </Section>

      <Section title={copy.colors}>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {COLOR_KEYS.map((key) => (
            <ColorField key={key} label={copy.colorNames[key]} value={theme.colors[key]} onChange={(color) => edit({ colors: { ...theme.colors, [key]: color } })} />
          ))}
        </div>
      </Section>

      <Section title={copy.answerColors}>
        <ChoiceGroup
          legend={copy.answerColors}
          hideLegend
          options={(["shared", "perPosition"] as const).map((mode) => ({ value: mode, label: copy.answerMode[mode] }))}
          value={theme.answerColors.mode}
          onChange={(mode) => edit({ answerColors: { ...theme.answerColors, mode } })}
        />
        {theme.answerColors.mode === "shared" ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <ColorField
              label={copy.sharedAnswerColor}
              value={theme.answerColors.shared}
              onChange={(shared) => edit({ answerColors: { ...theme.answerColors, shared } })}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {perPositionColors(theme.answerColors.perPosition).map((color, index) => (
              <ColorField
                key={index}
                label={copy.answerColor(index + 1)}
                value={color}
                onChange={(next) =>
                  edit({ answerColors: { ...theme.answerColors, perPosition: theme.answerColors.perPosition.map((current, at) => (at === index ? next : current)) } })
                }
              />
            ))}
          </div>
        )}
      </Section>

      <Section title={copy.background}>
        <BackgroundField legend={copy.background} value={theme.background} colors={theme.colors} onChange={(background) => edit({ background })} />
      </Section>

      <Section title={copy.shapes}>
        <RangeField label={copy.radius} min={0} max={RADIUS_MAX} value={theme.radius} format={(radius) => `${radius} px`} onChange={(radius) => edit({ radius })} />
        <ChoiceGroup
          legend={copy.layout}
          options={ANSWER_LAYOUTS.map((layout) => ({ value: layout, label: copy.layouts[layout] }))}
          value={theme.answerLayout}
          onChange={(answerLayout) => edit({ answerLayout })}
        />
        <ChoiceGroup
          legend={copy.labels}
          options={OPTION_LABELS.map((style) => ({ value: style, label: copy.labelStyles[style] }))}
          value={theme.optionLabels}
          onChange={(optionLabels) => edit({ optionLabels })}
        />
      </Section>
    </div>
  );
}
