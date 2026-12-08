/* CS-09's rebuild mark, on its own so the composer's List (SW-03b) and a suggestion's tiles (SW-03a) draw it without the
   legacy tree (`TreeNode`, which re-exports it). */

import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { data as dataType } from "@/lib/theme/type";

/**
 * What a rebuild's tree says about each row, as an accent and a small label.
 *
 * INHERITED IS THE QUIET ONE, and that is the whole design. A rebuild opens
 * holding somebody else's work; the creator's own contribution is what they
 * need to see. So the material they arrived with recedes to a grey barely above
 * the background, and only what they have touched carries colour — orange for a
 * part they changed, teal for a part they added, matching what those two
 * colours already mean everywhere else in the application.
 *
 * Inherited has no pill: a label on every unchanged row is noise on the
 * majority of the tree, and its silence is already the answer.
 */
export const REBUILD_TREATMENT: Record<
  "inherited" | "removed" | NodeTreatment["kind"],
  { accent: string; pill: string | null; colour: string }
> = {
  inherited: { accent: t.line, pill: null, colour: t.text2 },
  changed: { accent: t.action, pill: "changed", colour: t.action },
  added: { accent: t.evidence, pill: "new", colour: t.evidence },
  // CS-09: a step that moved reads as a place, a pair that rests on place alone says it is not sure (`t.lit`).
  moved: { accent: t.line, pill: "moved", colour: t.text2 },
  unsure: { accent: t.lit, pill: "not sure", colour: t.lit },
  // SW-03a P1: a tile a suggestion takes out of its step. Listed, as CS-09 lists a removed step.
  removed: { accent: t.line, pill: "taken out", colour: t.text2 },
};

/** What a mark says: the pill's word, a move with where it came from, or that a pair is not sure. */
export function treatmentWords(treatment: NodeTreatment): string {
  if (treatment.kind === "moved") return treatment.fromStep ? `Moved · From Step ${treatment.fromStep}` : `Moved from Step ${treatment.from}`;
  if (treatment.kind === "unsure") return treatment.fromStep ? `Not sure it is the same step · From Step ${treatment.fromStep}` : "Not sure it is the same step";
  return REBUILD_TREATMENT[treatment.kind].pill ?? "";
}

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
