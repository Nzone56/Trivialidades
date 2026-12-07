import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

const charClass = "inline-block whitespace-pre transition-transform duration-700 ease-spring motion-reduce:transition-none";

interface RollTextProps extends Omit<ComponentProps<"span">, "children"> {
  children: string;
}

/**
 * Label whose letters roll up one by one when the nearest `group/roll` ancestor is hovered or focused (pill buttons,
 * links). Screen readers get the plain text once; the two animated layers are hidden from them.
 */
export function RollText({ children, className, ...props }: RollTextProps) {
  const chars = Array.from(children);
  const layer = (moved: string) =>
    chars.map((char, index) => (
      <span key={index} className={cn(charClass, moved)} style={{ transitionDelay: `${index * 14}ms` }}>
        {char}
      </span>
    ));

  return (
    <span className={cn("relative inline-flex overflow-hidden", className)} {...props}>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true" className="flex">
        {layer("group-hover/roll:-translate-y-full group-focus-visible/roll:-translate-y-full")}
      </span>
      <span aria-hidden="true" className="absolute inset-0 flex">
        {layer("translate-y-full group-hover/roll:translate-y-0 group-focus-visible/roll:translate-y-0")}
      </span>
    </span>
  );
}
