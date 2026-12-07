import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/shared/lib/utils";

const pillButtonVariants = cva(
  [
    "group/roll relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap outline-none select-none",
    "transition-[background-color,color,box-shadow,scale] duration-500 ease-spring active:scale-97 motion-reduce:transition-none",
    "focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  ],
  {
    variants: {
      variant: {
        accent: "bg-primary text-primary-foreground hover:bg-foreground hover:text-background",
        paper: "bg-foreground text-background hover:bg-primary hover:text-primary-foreground",
        outline: "text-foreground ring-1 ring-border ring-inset hover:bg-foreground hover:text-background hover:ring-foreground",
        ghost: "text-foreground hover:bg-muted",
        danger: "bg-destructive text-background hover:bg-foreground",
        "danger-ghost": "text-destructive hover:bg-muted",
      },
      size: {
        sm: "h-11 px-4 text-sm has-data-[slot=pill-icon]:pr-1",
        md: "h-12 px-5 text-sm has-data-[slot=pill-icon]:pr-1.5",
        lg: "h-14 px-7 text-base has-data-[slot=pill-icon]:pr-2",
        icon: "size-11",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: { variant: "accent", size: "md" },
  }
);

interface PillButtonProps extends ComponentProps<"button">, VariantProps<typeof pillButtonVariants> {
  /** Render the child element (a link, a label) with the button's look. */
  asChild?: boolean;
}

/** The app's button: a rounded pill with press physics. Put a `RollText` inside for the letter-roll hover. */
export function PillButton({ className, variant, size, asChild = false, ...props }: PillButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return <Component data-slot="pill-button" className={cn(pillButtonVariants({ variant, size }), className)} {...props} />;
}

const pillIconVariants = cva(
  "flex size-9 shrink-0 items-center justify-center rounded-full transition-transform duration-500 ease-spring group-hover/roll:translate-x-0.5 group-hover/roll:-translate-y-0.5 group-hover/roll:scale-105 motion-reduce:transition-none",
  {
    variants: {
      tone: {
        ink: "bg-background text-foreground",
        accent: "bg-primary text-primary-foreground",
      },
    },
    defaultVariants: { tone: "ink" },
  }
);

/** The trailing icon of a pill button, in its own circle that nudges toward the arrow's direction on hover. */
export function PillIcon({ className, tone, ...props }: ComponentProps<"span"> & VariantProps<typeof pillIconVariants>) {
  return <span data-slot="pill-icon" aria-hidden="true" className={cn(pillIconVariants({ tone }), className)} {...props} />;
}

export { pillButtonVariants };
