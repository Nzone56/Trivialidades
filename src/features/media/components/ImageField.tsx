"use client";

import { useId, type ChangeEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import Image from "next/image";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import { MEDIA_COPY } from "../copy";
import { useMediaUpload } from "../hooks/useMediaUpload";
import { mediaUrl } from "../lib/paths";

const copy = MEDIA_COPY.image;

interface ImageFieldProps {
  /** Stored path (`images/<uuid>.webp`) or null. */
  value: string | null;
  onChange: (path: string | null) => void;
  /** Accessible name of the picker, e.g. "Portada". */
  label: string;
  /** `compact`: a 44 px square for option rows. */
  variant?: "default" | "compact";
  className?: string;
}

/**
 * Pick, preview, replace or remove one image. The file is resized to WebP in the browser and uploaded at once; the
 * parent only keeps the path. Replaced files that never get saved are swept by the daily cron.
 */
export function ImageField({ value, onChange, label, variant = "default", className }: ImageFieldProps) {
  const inputId = useId();
  const { upload, isBusy, error } = useMediaUpload();
  const compact = variant === "compact";

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = await upload({ kind: "image", file });
    if (result.ok) onChange(result.media.path);
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center gap-2">
        <label
          htmlFor={inputId}
          aria-busy={isBusy || undefined}
          className={cn(
            "relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border border-dashed bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            "has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            compact ? "size-11 rounded-md" : "aspect-video w-full max-w-sm rounded-lg",
            isBusy && "animate-pulse"
          )}
        >
          {value ? (
            <Image src={mediaUrl(value)} alt={copy.preview(label)} fill unoptimized sizes={compact ? "44px" : "384px"} className="object-cover" />
          ) : (
            <span className="flex items-center gap-2 text-sm">
              <ImagePlus aria-hidden="true" className="size-5" />
              {!compact && (isBusy ? copy.uploading : copy.choose)}
            </span>
          )}
          <input
            id={inputId}
            type="file"
            accept="image/*"
            aria-label={value ? `${copy.change}: ${label}` : `${copy.choose}: ${label}`}
            className="sr-only"
            disabled={isBusy}
            onChange={onFile}
          />
        </label>
        {value && (
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`${copy.remove}: ${label}`} disabled={isBusy} onClick={() => onChange(null)}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
