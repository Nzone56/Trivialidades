"use client";

import { useRef, type ComponentProps } from "react";

import { scrubWords } from "@/shared/animations/type";
import { SplitText, useGSAP } from "@/shared/lib/gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";

/** A statement paragraph whose words light up one by one as it scrolls through the viewport. */
export function ScrubWords({ children, ...props }: Omit<ComponentProps<"p">, "ref">) {
  const ref = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      const element = ref.current;
      if (!element || prefersReducedMotion()) return;
      SplitText.create(element, { type: "words", autoSplit: true, onSplit: (self) => scrubWords(element, self.words) });
    },
    { scope: ref }
  );

  return (
    <p ref={ref} {...props}>
      {children}
    </p>
  );
}
