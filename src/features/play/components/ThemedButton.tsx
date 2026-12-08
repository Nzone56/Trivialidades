import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/shared/lib/utils";

const themedButtonVariants = cva(
  [
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full font-semibold outline-none select-none",
    "transition-[filter,scale,box-shadow] duration-300 ease-spring hover:brightness-110 active:scale-97 motion-reduce:transition-none",
    "focus-visible:ring-3 focus-visible:ring-(--t-text) focus-visible:ring-offset-2 focus-visible:ring-offset-(--t-bg-color)",
    "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100",
  ],
  {
    variants: {
      variant: {
        accent: "bg-(--t-accent) text-(--t-accent-text)",
        surface: "bg-(--t-surface) text-(--t-text) ring-1 ring-(--t-text-muted)/40 ring-inset",
        ghost: "text-(--t-text) hover:bg-(--t-surface)",
      },
      size: {
        md: "px-5 text-sm",
        lg: "min-h-14 px-7 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "accent", size: "md" },
  }
);

interface ThemedButtonProps extends ComponentProps<"button">, VariantProps<typeof themedButtonVariants> {
  asChild?: boolean;
}

/** A button in the trivia's own colors (the `--t-*` variables), for the play screens. */
export function ThemedButton({ className, variant, size, asChild = false, type = "button", ...props }: ThemedButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return <Component {...(asChild ? {} : { type })} className={cn(themedButtonVariants({ variant, size }), className)} {...props} />;
}
