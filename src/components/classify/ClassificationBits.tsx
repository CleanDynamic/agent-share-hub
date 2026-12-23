/* CA-16: the small pieces every surface that shows a classification shares: the two card lines and the provenance dot
   (CL-02: the Regulated area tag is gone). The Gallery card, the Classification Card's preview and the build page all draw these, so the
   words and the look cannot drift apart. Tokens only; mono is Geist Mono. */

import type { CSSProperties } from "react";

import { underLine, type CardLine } from "@/lib/classify/lines";
import type { Provenance } from "@/lib/classify/types";
import { r } from "@/lib/theme/radius";
import { CONTROL } from "@/lib/theme/refinedControl";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

/** CL-09: where a value came from, in the step windows' tag recipe (`Tag` in `modalRecipes.tsx`), without the recipes. */
export function SourceMark({ children }: { children: string }) {
  return (
    <span data-testid="source-mark" style={{ ...CONTROL, boxSizing: "border-box", display: "inline-flex", alignItems: "center", flexShrink: 0, height: size.tag, padding: `0 ${space[2]}px`, borderRadius: r.chip, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "normal", color: t.text2, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

/** The two lines under a build's title: line 1 in the data face, line 2 and the notice under it. Nothing for a build with no classification. */
export function ClassificationLines({ lines, gap = 3 }: { lines: CardLine; gap?: number }) {
  const under = underLine(lines);
  if (lines.line1.length === 0 && !under) return null;
  return (
    <div data-card-part="classification" style={{ display: "flex", flexDirection: "column", gap, minWidth: 0 }}>
      {lines.line1.length > 0 ? (
        <p data-card-part="classification-1" style={{ margin: 0, fontFamily: DM_MONO, fontSize: 13, lineHeight: "17px", color: t.text, overflowWrap: "anywhere" }}>
          {lines.line1.join(" \u00B7 ")}
        </p>
      ) : null}
      {under ? (
        <p data-card-part="classification-2" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "17px", color: t.text2, overflowWrap: "anywhere" }}>
          {under}
        </p>
      ) : null}
    </div>
  );
}

export const PROVENANCE_WORDS: Record<"maker" | "reader", Record<Provenance, string>> = {
  maker: { derived: "Derived", stated: "Stated by you", none: "Not stated" },
  reader: { derived: "Derived", stated: "Stated by the builder", none: "Not stated" },
};

/** Where a value came from: a hollow ring (derived), a filled dot (stated), a dashed ring (not stated). The word is always there too. */
export function ProvenanceDot({ kind, viewer = "reader", showWord = false }: { kind: Provenance; viewer?: "maker" | "reader"; showWord?: boolean }) {
  const word = PROVENANCE_WORDS[viewer][kind];
  const dot: CSSProperties = {
    display: "inline-block",
    width: 8,
    height: 8,
    borderRadius: 4,
    boxSizing: "border-box",
    flexShrink: 0,
    ...(kind === "stated" ? { background: t.text, border: `1px solid ${t.text}` } : kind === "derived" ? { background: "transparent", borderWidth: 1, borderStyle: "solid", borderColor: t.text2 } : { background: "transparent", borderWidth: 1, borderStyle: "dashed", borderColor: t.label }),
  };
  return (
    <span title={word} data-provenance={kind} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span role="img" aria-label={word} style={dot} />
      {showWord ? <span style={{ fontFamily: FIGTREE, fontSize: 13, color: t.text2 }}>{word}</span> : null}
    </span>
  );
}
