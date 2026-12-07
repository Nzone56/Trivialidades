"use client";

import { useId, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight } from "lucide-react";
import { useForm } from "react-hook-form";

import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { fieldLabelClass, fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { RollText } from "@/shared/components/brand/text/RollText";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

import { PLAYERS_COPY } from "../copy";
import { NICKNAME_MAX } from "../lib/nickname";
import { nicknameFormSchema, type NicknameFormInput } from "../types/nickname";
import type { IdentityResult } from "../types/player";

const copy = PLAYERS_COPY.identity;

interface NicknameFormProps {
  defaultNickname?: string;
  submitLabel: string;
  /** Runs the Server Action; a failure's message is shown under the field. */
  onSubmit: (nickname: string) => Promise<IdentityResult>;
  onSuccess: (name: string) => void;
  onCancel?: () => void;
}

/** One nickname field with the shared rules, used for new guests and for renaming. */
export function NicknameForm({ defaultNickname = "", submitLabel, onSubmit, onSuccess, onCancel }: NicknameFormProps) {
  const fieldId = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NicknameFormInput>({ resolver: zodResolver(nicknameFormSchema), defaultValues: { nickname: defaultNickname } });

  const submit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await onSubmit(values.nickname);
      if (result.ok) onSuccess(result.name);
      else setServerError(result.error);
    });
  });

  const error = errors.nickname?.message ?? serverError;
  const describedBy = `${fieldId}-hint${error ? ` ${fieldId}-error` : ""}`;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={fieldId} className={fieldLabelClass}>
          {copy.nicknameLabel}
        </Label>
        <Input
          id={fieldId}
          autoComplete="nickname"
          autoCapitalize="words"
          enterKeyHint="go"
          maxLength={NICKNAME_MAX + 10}
          className={fieldVariants({ size: "lg" })}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...register("nickname")}
        />
        <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
          {copy.nicknameHint}
        </p>
        {error && (
          <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <PillButton type="submit" size="lg" className="w-full justify-between" disabled={isPending}>
        <RollText>{isPending ? copy.submitting : submitLabel}</RollText>
        <PillIcon>
          <ArrowUpRight />
        </PillIcon>
      </PillButton>
      {onCancel && (
        <PillButton type="button" variant="ghost" className="w-full" disabled={isPending} onClick={onCancel}>
          <RollText>{copy.cancel}</RollText>
        </PillButton>
      )}
    </form>
  );
}
