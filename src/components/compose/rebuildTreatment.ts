/* CS-09's rebuild treatment: the accent, pill and colour of each mark, and the words a mark says. Kept out of `rebuildMark.tsx` so
   that file exports only the component. */

import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { t } from "@/lib/theme/tokens";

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
