/* AG-09 Part 3: an agent's copy buttons, on the build page and in the composer's panel: only the ones it has. */

import { useState, type CSSProperties } from "react";

import { Button } from "@/components/brand/Button";
import { MADE_FROM_DETAILS } from "@/lib/build/agentCode";
import { AGENT_COPIES_COPY, agentCopiesOf } from "@/lib/build/agentCopies";
import type { Step } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import { copyText } from "@/lib/connect/copyText";
import { COPY_TEXT_FAILED } from "@/lib/copy/copy";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { BUTTON_PAD_SMALL_TEXT } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

/** `say` tells the page what was copied; without one the row says it itself. */
export function AgentCopies({ step, parts, tree, say, style }: { step: Step; parts: readonly Step[]; tree?: readonly NodeTree[]; say?: (words: string) => void; style?: CSSProperties }) {
  const [said, setSaid] = useState("");
  const copies = agentCopiesOf(step, parts, tree);
  if (copies.length === 0) return null;
  const tell = say ?? setSaid;
  return (
    <div data-testid="agent-copies" role="group" aria-label={AGENT_COPIES_COPY.label} style={{ display: "flex", flexDirection: "column", gap: space[2], ...style }}>
      <div style={{ display: "flex", gap: space[2], flexWrap: "wrap" }}>
        {copies.map((copy) => (
          <Button key={copy.kind} style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => void copyText(copy.text).then((ok) => tell(ok ? AGENT_COPIES_COPY.copied[copy.kind] : COPY_TEXT_FAILED))}>
            {copy.label}
          </Button>
        ))}
      </div>
      {copies.some((copy) => copy.made) ? <span style={text(textStep.meta, 400, t.label)}>{copies.length > 1 ? AGENT_COPIES_COPY.note : MADE_FROM_DETAILS}</span> : null}
      {say ? null : <span role="status" style={text(textStep.meta, 400, t.label)}>{said}</span>}
    </div>
  );
}
