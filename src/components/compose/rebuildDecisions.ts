/* CS-09b: the builder's decisions about a step the matcher was not sure of. Pair it takes the source step it was paired with by
   place; Keep it as new says it is a new step. Both are written to the draft's `making.rebuild_pairs` by the workspace and read
   back by `matchNodes`, so a decision is never guessed over. A context, so the tree's rows need no new props. */

import { createContext, useContext } from "react";

export interface RebuildDecisions {
  /** Pair the draft's step with this source step. */
  pair: (draftNodeId: string, sourceNodeId: string) => void;
  /** Say the draft's step is new, whatever it looks like. */
  keepNew: (draftNodeId: string) => void;
}

export const RebuildDecisionsContext = createContext<RebuildDecisions | null>(null);

export const useRebuildDecisions = (): RebuildDecisions | null => useContext(RebuildDecisionsContext);

export const DECISIONS_COPY = {
  pair: "Pair it",
  keepNew: "Keep it as new",
  unsure: (sourceTitle: string | null) => (sourceTitle ? `Not sure this is the same step as '${sourceTitle}'` : "Not sure this is the same step"),
} as const;
