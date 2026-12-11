/* CS-09's rebuild mark, on its own so the composer's List (SW-03b) and a suggestion's tiles (SW-03a) draw it without the
   legacy tree (`TreeNode`). The treatment table and its words are in `rebuildTreatment.ts`, so this file only exports a component. */

import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { r } from "@/lib/theme/radius";

import { REBUILD_TREATMENT } from "./rebuildTreatment";
import { t } from "@/lib/theme/tokens";
import { data as dataType } from "@/lib/theme/type";

/** CS-09's mark as a small outlined label in the mark's colour: the rebuild tree's rows, and SW-03a's suggested tiles. */
export function MarkPill({ kind, words }: { kind: keyof typeof REBUILD_TREATMENT; words: string }) {
  const { colour } = REBUILD_TREATMENT[kind];

  return (
    <span
      data-testid="rebuild-node-pill"
      style={{
        ...dataType,
        flexShrink: 0,
        fontSize: 10,
        padding: "1px 4px",
        /* --r-chip. Nothing is a pill: the capsule rule was removed with the
           rest of the shape language, and 100px on a badge is off-brand now. */
        borderRadius: r.chip,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: colour,
        background: "transparent",
        color: colour,
        whiteSpace: "nowrap",
      }}
    >
      {words}
    </span>
  );
}
