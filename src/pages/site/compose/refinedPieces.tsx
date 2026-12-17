/* UI-P93 — the composer's refined pieces, shared by its forks: the number tile (UI-P90's), the tool's mark and the
   quiet words of a row. Their styles are in `refinedStyles.ts`. */

import type { CSSProperties, ReactNode } from "react";

import { ModelMark } from "@/components/brand/ModelMark";
import { markFor } from "@/lib/models/marks";
import { CONTROL } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import { text, tnum } from "./refinedStyles";

/* ── pieces ── */

/** The step's number in a 24 control tile, Geist Mono 11. */
export function NumberTile({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      style={{
        ...CONTROL,
        flexShrink: 0,
        minWidth: 24,
        height: 24,
        padding: "0 4px",
        boxSizing: "border-box",
        borderRadius: 6,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: DM_MONO,
        fontSize: textStep.meta,
        lineHeight: "normal",
        color: t.text,
        ...tnum,
      }}
    >
      {children}
    </span>
  );
}

/** The tool's real mark, or a 6px square when it has none. Kept in the Synth draft: tools keep their icons. */
export function ToolMark({ tool, model, size }: { tool?: string | null; model?: string | null; size: 14 | 16 | 20 | 24 }) {
  if (markFor({ tool, model }) === null) {
    return <span aria-hidden="true" style={{ width: 6, height: 6, margin: (size - 6) / 2, borderRadius: 1, background: t.label, flexShrink: 0 }} />;
  }
  return (
    <span style={{ display: "inline-flex", flexShrink: 0, color: t.text }}>
      <ModelMark tool={tool} model={model} size={size} />
    </span>
  );
}

/** "Uses", "Goes into", "words": the quiet 11.5 `--label` words of a row. */
export function Quiet({ children, style, said }: { children: ReactNode; style?: CSSProperties; /** LC-00: the dev check's mark, when this line repeats what the screen says. */ said?: { "data-said"?: string } }) {
  return <span {...said} style={{ ...text(textStep.meta, 400, t.label), ...style }}>{children}</span>;
}

/**
 * CA-03: one quiet line led by a 7px dot: how a step ran ("On a schedule · Weekdays 07:30"), what an agent remembers,
 * how a check went. State is a small mark, not a coloured card: the dot carries it, in `--label` for a plain fact,
 * `--evidence` for a pass and `--cat-breakage` for a failure; the words are 12 `--text2`.
 */
export function DotLine({ dot = t.label, children, style, testId }: { dot?: string; children: ReactNode; style?: CSSProperties; testId?: string }) {
  return (
    <span data-testid={testId} style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, ...text(textStep.meta, 400, t.text2), lineHeight: "18px", ...style }}>
      <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: dot, flexShrink: 0 }} />
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
    </span>
  );
}

/** CA-03 P5: the words a check is shown with, in the composer and on the build page. */
export const CHECK_COPY = {
  eyebrow: "Check · how it checked its work",
  tested: "Test description",
  passing: "Pass criteria",
  failed: "Failure notes",
} as const;

