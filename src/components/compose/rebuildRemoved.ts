// CS-09: the steps a rebuild no longer has. They have no tile, so one line names them: the legacy workspace's anatomy panel and,
// since SW-11a, the current composer's List read the same words.

import type { NodeRef } from "@/lib/build";

export const stepName = (step: NodeRef) => step.title?.trim() || `Untitled ${step.type_label.toLowerCase()}`;

/** "1 step removed: Draft the reply", "3 steps removed: Draft the reply, and 2 more". */
export function removedLine(removed: readonly NodeRef[]): string {
  const more = removed.length - 1;
  return `${removed.length} ${removed.length === 1 ? "step" : "steps"} removed: ${stepName(removed[0])}${more > 0 ? `, and ${more} more` : ""}`;
}
