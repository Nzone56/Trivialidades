import { Toaster } from "@/shared/components/ui/sonner";

/**
 * The app's toasts in the brand look: a raised dark card with the icon in a colored circle (accent for success,
 * danger for errors). Sonner's own styles are off (`unstyled`); it still handles stacking, swipe and timing.
 */
export function AppToaster() {
  return (
    <Toaster
      theme="dark"
      // Bottom: the builder's sticky bar owns the top of the screen.
      position="bottom-center"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-center gap-3 rounded-xl bg-secondary p-2 pr-5 text-sm text-secondary-foreground shadow-2xl ring-1 ring-foreground/15 *:data-icon:flex *:data-icon:size-8 *:data-icon:shrink-0 *:data-icon:items-center *:data-icon:justify-center *:data-icon:rounded-full *:data-icon:bg-background",
          content: "flex min-w-0 flex-1 flex-col gap-0.5",
          title: "font-medium",
          description: "text-muted-foreground",
          success: "*:data-icon:bg-primary *:data-icon:text-primary-foreground",
          error: "ring-destructive/40 *:data-icon:bg-destructive *:data-icon:text-background",
          warning: "*:data-icon:bg-warning *:data-icon:text-background",
        },
      }}
    />
  );
}
