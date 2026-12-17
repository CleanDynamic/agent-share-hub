// SV-30 P9: the one line above a Code tile's code: what it belongs to and where it runs, in --label. Nothing when neither is set.

import type { CSSProperties } from "react";

import { partLine } from "@/lib/build/codePart";
import { t } from "@/lib/theme/tokens";
import { text } from "./refinedStyles";
import type { Step } from "@/lib/build/graph";

import { codeMonoLineOf } from "@/lib/build/tileLines";
import { DM_MONO, textStep } from "@/lib/theme/type";

export function CodePartLine({ step, style }: { step: Pick<Step, "partOf" | "runsWhere">; style?: CSSProperties }) {
  const line = partLine(step);
  if (!line) return null;
  return (
    <span data-testid="code-part-line" style={{ ...text(textStep.meta, 400, t.label), ...style }}>
      {line}
    </span>
  );
}

/** WD-14 Part 2: the one mono line a code tile shows under its title, and no code. The reader window opens with the same line. */
export function CodeMonoLine({ step, style }: { step: Step; style?: CSSProperties }) {
  return (
    <span data-testid="code-mono-line" style={{ fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "19px", color: t.text2, overflowWrap: "anywhere", ...style }}>
      {codeMonoLineOf(step)}
    </span>
  );
}
