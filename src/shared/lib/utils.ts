import { createCn } from "cn/config";

// The brand's display sizes (globals.css @theme) are font sizes, not colors: without this, `cn("text-display text-primary")`
// would treat both as text colors and drop the size.
export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: ["display", "headline", "statement"] }] } },
});
