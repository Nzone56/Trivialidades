import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * An endless horizontal band. The content is rendered twice and the track slides by half its width, so the loop is
 * seamless; the copy is hidden from screen readers. Still under reduced motion.
 */
export function Marquee({ children, className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("flex overflow-hidden", className)} {...props}>
      <div className="flex w-max shrink-0 motion-safe:animate-marquee">
        <div className="flex shrink-0">{children}</div>
        <div aria-hidden="true" className="flex shrink-0">
          {children}
        </div>
      </div>
    </div>
  );
}
