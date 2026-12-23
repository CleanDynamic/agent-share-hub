/**
 * TR-02 (tile rule Decision 4): the one count of a build's steps and outputs. A step is what was sent to the harness or done by hand:
 * the numbered steps of the List. An output is a piece a step brought back, inside it. What was sent with a step is neither. Every
 * place that says "17 steps" reads this. PURE.
 */

import { buildStepsBare, type Step } from "./graph";
import { groupOutputs, stepGroupsOf } from "./stepGroups";
import type { NodeTree } from "./types";

export interface StepAndOutputCounts {
  steps: number;
  outputs: number;
}

/** The same count where the steps are already read: a session's steps, or a build's. `outputs` is `groupOutputs`; absent, none are known. */
export function countsOfSteps(steps: readonly Pick<Step, "id">[], outputs: Readonly<Record<string, readonly unknown[]>> = {}): StepAndOutputCounts {
  return { steps: steps.length, outputs: steps.reduce((sum, step) => sum + (outputs[step.id]?.length ?? 0), 0) };
}

export function stepAndOutputCounts(tree: readonly NodeTree[]): StepAndOutputCounts {
  const steps = buildStepsBare(tree);
  return countsOfSteps(steps, groupOutputs(stepGroupsOf(steps, tree)));
}

/** "17 steps", "1 step". */
export const stepsWords = (n: number): string => `${n.toLocaleString("en-GB")} ${n === 1 ? "step" : "steps"}`;

/** "3 steps · 7 outputs"; no outputs, no second count (TR-01). */
export const countsWords = ({ steps, outputs }: StepAndOutputCounts): string => [stepsWords(steps), outputs > 0 ? `${outputs.toLocaleString("en-GB")} ${outputs === 1 ? "output" : "outputs"}` : null].filter(Boolean).join(" · ");
