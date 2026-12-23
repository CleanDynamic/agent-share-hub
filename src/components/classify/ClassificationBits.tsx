/* CL-09: the one piece every surface that shows a classification shares, so its look cannot drift apart. Tokens only. */

import { r } from "@/lib/theme/radius";
import { CONTROL } from "@/lib/theme/refinedControl";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

/** CL-09: where a value came from, in the step windows' tag recipe (`Tag` in `modalRecipes.tsx`), without the recipes. */
export function SourceMark({ children }: { children: string }) {
  return (
    <span data-testid="source-mark" style={{ ...CONTROL, boxSizing: "border-box", display: "inline-flex", alignItems: "center", flexShrink: 0, height: size.tag, padding: `0 ${space[2]}px`, borderRadius: r.chip, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "normal", color: t.text2, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}
