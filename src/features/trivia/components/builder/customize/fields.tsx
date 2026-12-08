"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";

import { fieldLabelClass, fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import { cn } from "@/shared/lib/utils";

/**
 * The small controls every customization tab is built from. Native radios and ranges keep keyboard and screen-reader
 * behavior for free; they are only restyled.
 */

export function Section({ title, hint, children, className }: { title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-6 border-t border-border pt-8 first:border-t-0 first:pt-0", className)}>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Shown before the label, e.g. a font sample or a color swatch. */
  adornment?: ReactNode;
  /** Inline style for the label text, e.g. its own font. */
  labelStyle?: CSSProperties;
}

interface ChoiceGroupProps<T extends string> {
  legend: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Hide the legend visually (it stays for screen readers). */
  hideLegend?: boolean;
  className?: string;
}

/** One choice out of a few, as pills. A real radio group: arrow keys move between options. */
export function ChoiceGroup<T extends string>({ legend, options, value, onChange, hideLegend, className }: ChoiceGroupProps<T>) {
  const name = useId();
  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-3", className)}>
      <legend className={cn(fieldLabelClass, "mb-3", hideLegend && "sr-only")}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium ring-1 ring-border transition-[background-color,color,box-shadow] duration-300 ease-spring",
              "hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-primary/40",
              "has-checked:bg-primary has-checked:text-primary-foreground has-checked:ring-primary"
            )}
          >
            <input type="radio" className="sr-only" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
            {option.adornment}
            <span style={option.labelStyle}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;

/** A color: the native picker plus a hex field. The hex is applied once it is a full `#rrggbb`. */
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  // Follow outside changes (a preset, a reset) without an effect.
  if (value !== shown) {
    setShown(value);
    setText(value);
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className={fieldLabelClass}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="size-12 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-1 transition-[border-color] duration-300 hover:border-foreground/40 [&::-moz-color-swatch]:rounded-xs [&::-webkit-color-swatch]:rounded-xs [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
        />
        <Input
          id={id}
          value={text}
          maxLength={7}
          spellCheck={false}
          autoCapitalize="none"
          className={cn(fieldVariants(), "min-w-0 font-mono text-sm uppercase md:text-sm")}
          onChange={(event) => {
            const next = event.target.value.trim();
            setText(next);
            if (HEX.test(next)) onChange(next.toLowerCase());
          }}
          onBlur={() => setText(value)}
        />
      </div>
    </div>
  );
}

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** The value as read out next to the label. */
  format?: (value: number) => string;
  /** A fuller name for screen readers when the visible label is short (e.g. several "Volumen" sliders). */
  ariaLabel?: string;
}

export function RangeField({ label, value, min, max, step = 1, onChange, format = String, ariaLabel }: RangeFieldProps) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={fieldLabelClass}>
          {label}
        </label>
        <output htmlFor={id} className="shrink-0 font-mono text-sm whitespace-nowrap text-foreground tabular-nums">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full cursor-pointer accent-primary"
      />
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** A setting that is on or off. The whole row is the click target. */
export function ToggleRow({ label, hint, checked, onChange }: ToggleRowProps) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <label htmlFor={id} className="flex cursor-pointer flex-col gap-0.5">
        <span className="font-medium">{label}</span>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function TextField({ label, value, maxLength, onChange, placeholder }: TextFieldProps) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className={fieldLabelClass}>
        {label}
      </label>
      <Input id={id} value={value} maxLength={maxLength} placeholder={placeholder} className={fieldVariants()} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  suffix?: string;
}

/** A whole number, clamped to its range when the field loses focus. */
export function NumberField({ label, value, min, max, onChange, suffix }: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(String(value));
  }
  const commit = () => {
    const parsed = Math.round(Number(text));
    const next = Number.isFinite(parsed) && text.trim() !== "" ? Math.min(max, Math.max(min, parsed)) : value;
    setText(String(next));
    if (next !== value) onChange(next);
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className={fieldLabelClass}>
        {label}
      </label>
      <div className="flex items-center gap-3">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={text}
          className={cn(fieldVariants(), "w-32 font-mono tabular-nums")}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
          }}
        />
        {suffix && <span className="text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}
