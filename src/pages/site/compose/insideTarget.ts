/* TR-10 Part 1: which step "Inside Step n" is, and what that step cannot take. PURE.

   It is the selected step, or the step the selected piece is inside. A selected tile nothing goes inside (a tool, a dataset on its own)
   gives the step before it. With nothing selected, or a selection in another session than the menu's, it is the last step of the menu's
   session. Null when that session has no step a piece could go inside. */

import { CODE_TYPE, DATASET_TYPE, groupKey, groupOfStep, nestHomeRefusal, REPO_TYPE, type SessionGroup, type Step, type StepKind } from "@/lib/build/graph";
import type { NextNumbers } from "@/lib/build/codePlaces";
import { sentTilesOf, type GroupOutput } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";

import type { InsideKey, InsideTarget } from "./addItems";

/** The kinds that do work, so something can be sent with them or brought back by them. */
const TAKES_PIECES: ReadonlySet<StepKind> = new Set<StepKind>(["prompt", "code", "agent", "team", "decision", "check", "manual"]);

type Outputs = Readonly<Record<string, readonly GroupOutput[]>>;

const holdsPiece = (step: Step, id: string, outputs: Outputs): boolean =>
  step.id === id || (step.attachments ?? []).some((one) => one.id === id) || (outputs[step.id] ?? []).some((one) => one.id === id) || [...step.children, ...(step.sentWith ?? [])].some((one) => holdsPiece(one, id, outputs));

/** The top-level step a step or a piece is, or is inside. */
export const stepHolding = (steps: readonly Step[], outputs: Outputs, id: string | null): Step | null => (id ? (steps.find((step) => holdsPiece(step, id, outputs)) ?? null) : null);

export function insideTargetOf({ steps, groups, tree, outputs, selectedId, session }: { steps: readonly Step[]; groups: readonly SessionGroup[]; tree: readonly NodeTree[]; outputs: Outputs; selectedId: string | null; session: string | null }): InsideTarget | null {
  const sessionOf = (step: Step) => {
    const group = groupOfStep(groups, step);
    return group ? groupKey(group) : null;
  };
  const mine = session ? steps.filter((step) => sessionOf(step) === session) : [...steps];
  const chosen = stepHolding(mine, outputs, selectedId);
  const upTo = chosen ? mine.slice(0, mine.indexOf(chosen) + 1) : mine;
  const step = [...upTo].reverse().find((one) => TAKES_PIECES.has(one.kind) && one.number);
  if (!step) return null;
  const refuses: Partial<Record<InsideKey, string>> = {};
  for (const [key, type] of [["dataset", DATASET_TYPE], ["repo", REPO_TYPE]] as const) {
    const why = nestHomeRefusal(tree, step.id, type);
    if (why) refuses[key] = why;
  }
  return { id: step.id, number: step.number, refuses };
}

/** Whether a step takes a file, or code, as something sent with it. */
export const canSendInside = (tree: readonly NodeTree[], stepId: string, what: "file" | "code"): boolean => nestHomeRefusal(tree, stepId, what === "code" ? CODE_TYPE : undefined) === null;

/** The numbers a new piece takes in a step: `sent` after what was sent with it (a nested tile stands before a prompt's attachments and the step's subagents), `made` after everything. */
export function nextNumbersOf(step: Step, outputs: Outputs, attached = false): NextNumbers {
  const before = step.kind === "agent" || step.kind === "team" ? step.children.length : 0;
  const files = step.attachments?.length ?? 0;
  const nested = step.sentWith ?? [];
  const sent = attached ? sentTilesOf(step) + files : nested.filter((tile) => !tile.subagent).length;
  return { sent: `${step.number}.${before + sent + 1}`, made: `${step.number}.${before + nested.length + files + (outputs[step.id]?.length ?? 0) + 1}` };
}
