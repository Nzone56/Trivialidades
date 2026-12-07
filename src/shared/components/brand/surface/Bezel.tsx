import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/shared/lib/utils";

const bezelVariants = cva("rounded-xl p-1.5 ring-1", {
  variants: {
    tone: {
      default: "bg-foreground/3 ring-border",
      accent: "bg-primary/8 ring-primary/35",
    },
  },
  defaultVariants: { tone: "default" },
});

interface BezelProps extends ComponentProps<"div">, VariantProps<typeof bezelVariants> {
  /** Classes for the inner core (padding, layout). */
  innerClassName?: string;
}

/** A raised surface built as a thin outer shell around an inner core with its own highlight, like a plate in a tray. */
export function Bezel({ className, innerClassName, tone, children, ...props }: BezelProps) {
  return (
    <div data-slot="bezel" className={cn(bezelVariants({ tone }), className)} {...props}>
      <div className={cn("rounded-lg bg-card shadow-highlight", innerClassName)}>{children}</div>
    </div>
  );
}
