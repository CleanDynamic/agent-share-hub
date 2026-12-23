/* CL-06 Part 2: which outputs a person reviewed, from the Manual steps. PURE.

   Only a Manual step counts: a Check is a test, and by a model it is AI-graded evaluation. An agent asking before it acts
   is an approval of actions, not a review of an output. No field says that a step samples, handles exceptions or can stop
   a run, so those are read from its title and lines, and only when it says so. "No human review reported" is only ever
   the builder's answer. */

import { runsWhenOf } from "@/lib/build/decision";
import { gateOf } from "@/lib/build/teamFields";
import { usesOf } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

interface ReadTile {
  id: string;
  payload: Record<string, unknown>;
  node: NodeTree | null;
}

export interface ReviewsInput {
  manual: readonly ReadTile[];
  /** The results the builder counted, or every result while none is answered. */
  results: readonly ReadTile[];
  /** The build's results do nothing once made: one review of each is all there is to review. */
  isStatic: boolean;
}

const REVIEWS = /\b(review\w*|check(?:s|ed|ing)?|approv\w+|sign(?:s|ed)?[- ]?off|proof-?read\w*|read(?:s|ing)? (?:it|them|through|each|every|the)|verif\w+)\b/i;
const SAMPLES = /\b(sampl\w+|spot[- ]?check\w*|at random|one in (?:\d+|\w+)|\d+ (?:of|out of) (?:every )?\d+)\b/i;
const EXCEPTIONS = /\b(exceptions?|escalat\w+|flagged|unsure|edge cases?)\b/i;
const CAN_STOP = /\b(?:can|could|may|to|able to) (?:stop|pause|cancel|interrupt|halt)\b/i;
const EVERY = /\b(every|each|all)\b/i;

const wordsOf = (tile: ReadTile): string => {
  const { payload } = tile;
  const gate = gateOf(payload);
  const lines = Array.isArray(payload.lines) ? payload.lines.filter((line): line is string => typeof line === "string") : [];
  return [tile.node?.title, payload.title, payload.text, ...lines, gate?.approves].filter((part): part is string => typeof part === "string").join("\n");
};
const outputsUsed = (tile: ReadTile): string[] => usesOf({ payload: tile.payload as never }).filter((use) => use.kind === "output").map((use) => use.node_id);

export function readReviews({ manual, results, isStatic }: ReviewsInput): { value: string; ids: string[] }[] {
  const found = new Map<string, string[]>();
  const add = (value: string, id: string) => found.set(value, [...(found.get(value) ?? []), id]);
  /** Each result, by its own id and by the steps it came from. */
  const made = results.map((result) => new Set([result.id, ...outputsUsed(result)]));
  const reviewedBy = new Set<string>();
  const seen = new Set<number>();

  for (const tile of manual) {
    const gate = gateOf(tile.payload);
    // A reviewer agent approving is a model.
    if (gate?.by === "reviewer") continue;
    const words = wordsOf(tile);
    if (CAN_STOP.test(words)) add("human-monitoring-with-intervention", tile.id);
    if (gate && gate.blocks.length > 0) add("human-approval-before-continuing", tile.id);
    if (!gate && !REVIEWS.test(words)) continue;
    if (SAMPLES.test(words)) {
      add("sampled-output-review", tile.id);
      continue;
    }
    if (runsWhenOf(tile.payload.runs_when) || EXCEPTIONS.test(words)) {
      add("exceptions-reviewed", tile.id);
      continue;
    }
    const uses = outputsUsed(tile);
    const covers = made.flatMap((ids, at) => (uses.some((id) => ids.has(id)) ? [at] : []));
    if (covers.length === 0) continue;
    if (results.some((result) => uses.includes(result.id))) add("review-after-completion", tile.id);
    if (isStatic || EVERY.test(words)) {
      for (const at of covers) seen.add(at);
      reviewedBy.add(tile.id);
    }
  }
  if (results.length > 0 && seen.size === results.length) found.set("every-final-output-reviewed", [...reviewedBy]);
  return [...found].map(([value, ids]) => ({ value, ids }));
}
