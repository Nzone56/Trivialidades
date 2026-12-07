import type { ReactNode } from "react";

/**
 * A customization tab: its controls, with the live preview beside them. On phones the preview comes first, so each
 * change is visible right above the field; from `lg:` it sits on the right and stays in view while the controls scroll.
 */
export function CustomizeLayout({ preview, children }: { preview: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-12">
      {/* Capped below lg, so on a tablet it doesn't push the controls a whole screen down. */}
      <div className="mx-auto w-full max-w-md lg:sticky lg:top-28 lg:order-last lg:col-span-2 lg:max-w-none lg:self-start">{preview}</div>
      <div className="min-w-0 lg:col-span-3">{children}</div>
    </div>
  );
}
