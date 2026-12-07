"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight } from "lucide-react";
import { useForm } from "react-hook-form";

import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { fieldLabelClass, fieldVariants } from "@/shared/components/brand/field/fieldVariants";
import { RollText } from "@/shared/components/brand/text/RollText";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

import { ADMIN_COPY } from "../copy";
import { signIn } from "../server/actions";
import { signInSchema, type SignInInput } from "../types/signIn";

const copy = ADMIN_COPY.signIn;

export function SignInForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInInput>({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      // On success the action redirects, so a returned value is always a failure.
      const result = await signIn(values);
      setServerError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className={fieldLabelClass}>
          {copy.emailLabel}
        </Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          className={fieldVariants()}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className={fieldLabelClass}>
          {copy.passwordLabel}
        </Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          className={fieldVariants()}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        {errors.password && (
          <p id="password-error" className="text-sm text-destructive">
            {errors.password.message}
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {serverError}
        </p>
      )}

      <PillButton type="submit" size="lg" className="mt-2 w-full justify-between" disabled={isPending}>
        <RollText>{isPending ? copy.submitting : copy.submit}</RollText>
        <PillIcon>
          <ArrowUpRight />
        </PillIcon>
      </PillButton>
    </form>
  );
}
