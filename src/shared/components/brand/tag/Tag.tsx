import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/shared/lib/utils";

const tagVariants = cva("inline-flex h-7 w-fit shrink-0 items-center gap-2 rounded-full px-3 text-xs font-medium tracking-widest whitespace-nowrap uppercase", {
  variants: {
    variant: {
      accent: "bg-primary text-primary-foreground",
      outline: "text-muted-foreground ring-1 ring-border ring-inset",
      warning: "text-warning ring-1 ring-warning/40 ring-inset",
    },
  },
  defaultVariants: { variant: "outline" },
});

/** A small uppercase pill: eyebrows above headings and statuses. */
export function Tag({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof tagVariants>) {
  return <span data-slot="tag" className={cn(tagVariants({ variant }), className)} {...props} />;
}

/** A dot for a live status inside a `Tag`; it pulses unless motion is reduced. */
export function TagDot({ className, ...props }: ComponentProps<"span">) {
  return <span aria-hidden="true" className={cn("size-1.5 rounded-full bg-current motion-safe:animate-pulse-dot", className)} {...props} />;
}

export { tagVariants };
