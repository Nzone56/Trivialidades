"use client";

import type { Dispatch } from "react";

import { ImageField } from "@/features/media/components/ImageField";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="trivia-title">{copy.title}</Label>
        <Input
          id="trivia-title"
          className="h-11"
          maxLength={TITLE_MAX}
          value={draft.title}
          onChange={(event) => dispatch({ type: "setTitle", title: event.target.value })}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="trivia-slug">{copy.slug}</Label>
        <div className="flex h-11 items-center rounded-md border bg-muted focus-within:ring-3 focus-within:ring-ring/50">
          <span className="shrink-0 pl-3 text-sm text-muted-foreground">{copy.slugPrefix}</span>
          <input
            id="trivia-slug"
            className="h-full min-w-0 flex-1 rounded-r-md bg-background px-2 text-sm outline-none disabled:cursor-not-allowed disabled:bg-muted"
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
        <Label htmlFor="trivia-description">{copy.description}</Label>
        <Textarea
          id="trivia-description"
          rows={3}
          maxLength={DESCRIPTION_MAX}
          aria-describedby="trivia-description-hint"
          value={draft.description}
          onChange={(event) => dispatch({ type: "setGeneral", field: "description", value: event.target.value })}
        />
        <p id="trivia-description-hint" className="text-sm text-muted-foreground">
          {copy.descriptionHint}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{copy.cover}</span>
        <ImageField label={copy.cover} value={draft.coverPath} onChange={(path) => dispatch({ type: "setGeneral", field: "coverPath", value: path })} />
      </div>
    </div>
  );
}
