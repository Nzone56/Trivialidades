"use client";

import type { Dispatch } from "react";

import { ImageField } from "@/features/media/components/ImageField";
import { fieldLabelClass, fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../copy";
import type { BuilderAction } from "../../lib/builderReducer";
import { DESCRIPTION_MAX, SLUG_MAX, TITLE_MAX, type TriviaDraft } from "../../types/trivia";

const copy = TRIVIA_COPY.builder.general;

interface GeneralTabProps {
  draft: TriviaDraft;
  isSlugLocked: boolean;
  dispatch: Dispatch<BuilderAction>;
}

export function GeneralTab({ draft, isSlugLocked, dispatch }: GeneralTabProps) {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-5 lg:gap-12">
      <div className="flex flex-col gap-8 lg:col-span-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="trivia-title" className={fieldLabelClass}>
            {copy.title}
          </Label>
          <Input
            id="trivia-title"
            className={cn(fieldVariants({ size: "lg" }), "font-display font-semibold tracking-tight")}
            maxLength={TITLE_MAX}
            value={draft.title}
            onChange={(event) => dispatch({ type: "setTitle", title: event.target.value })}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="trivia-slug" className={fieldLabelClass}>
            {copy.slug}
          </Label>
          <div className="flex h-12 items-center overflow-hidden rounded-md border bg-muted transition-[border-color,box-shadow] duration-300 ease-spring focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/25">
            <span className="shrink-0 pr-1 pl-4 font-mono text-sm text-muted-foreground">{copy.slugPrefix}</span>
            <input
              id="trivia-slug"
              className="h-full min-w-0 flex-1 bg-background px-3 font-mono text-sm outline-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              maxLength={SLUG_MAX}
              autoCapitalize="none"
              spellCheck={false}
              disabled={isSlugLocked}
              aria-describedby={isSlugLocked ? "trivia-slug-locked" : undefined}
              value={draft.slug}
              onChange={(event) => dispatch({ type: "setSlug", slug: event.target.value.toLowerCase().replace(/\s+/g, "-") })}
            />
          </div>
          {isSlugLocked && (
            <p id="trivia-slug-locked" className="text-sm text-muted-foreground">
              {copy.slugLocked}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="trivia-description" className={fieldLabelClass}>
            {copy.description}
          </Label>
          <Textarea
            id="trivia-description"
            rows={3}
            maxLength={DESCRIPTION_MAX}
            className={fieldVariants({ size: "area" })}
            aria-describedby="trivia-description-hint"
            value={draft.description}
            onChange={(event) => dispatch({ type: "setGeneral", field: "description", value: event.target.value })}
          />
          <p id="trivia-description-hint" className="text-sm text-muted-foreground">
            {copy.descriptionHint}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 lg:col-span-2">
        <span className={fieldLabelClass}>{copy.cover}</span>
        <ImageField label={copy.cover} value={draft.coverPath} onChange={(path) => dispatch({ type: "setGeneral", field: "coverPath", value: path })} />
      </div>
    </div>
  );
}
