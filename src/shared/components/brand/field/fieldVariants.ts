import { cva } from "class-variance-authority";

/**
 * The brand look for the shadcn `Input`/`Textarea` (they stay untouched): taller, set on the page's ink, and an accent
 * edge on focus. Pass the result as `className`.
 */
export const fieldVariants = cva(
  [
    "rounded-md border-border bg-background px-4 text-base shadow-none md:text-base dark:bg-background",
    "transition-[border-color,box-shadow] duration-300 ease-spring hover:border-foreground/30",
    "focus-visible:border-primary focus-visible:ring-primary/25",
  ],
  {
    variants: {
      size: {
        md: "h-12",
        lg: "h-14 text-lg md:text-lg",
        area: "min-h-24 py-3",
      },
    },
    defaultVariants: { size: "md" },
  }
);

/** Field labels: quiet and small, so the values carry the weight. */
export const fieldLabelClass = "text-sm font-medium text-muted-foreground";
