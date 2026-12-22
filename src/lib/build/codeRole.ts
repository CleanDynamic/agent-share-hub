// WD-11 Part 1 (Decision 18): where a piece of code sits, worked out from the tree and nothing stored.
//
//   prompt  a code node at the top of a session: the code is the instruction, a step of its own ("Code prompt")
//   sent    nested in a prompt's step: sent with it ("3.1 · Code · Step 3")
//   made    carries `made_by`: made by that step, drawn as its output ("3.2 · Code · Step 3")
//   manual  nested in a manual step: written by hand ("6.1 · Code")

import { CODE_TYPE, MANUAL_STEP_TYPE, madeByOf, outputMakersOf } from "./graph";
import type { NodeTree } from "./types";

export type CodeRole = "prompt" | "sent" | "made" | "manual";

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

/** The role of `node` (a code node, or its id) in `tree`; null for anything that is not code or is not in the tree. */
export function codeRoleOf(tree: readonly NodeTree[], node: string | Pick<NodeTree, "id">): CodeRole | null {
  const id = typeof node === "string" ? node : node.id;
  const all = flat(tree);
  const found = all.find((candidate) => candidate.id === id);
  if (!found || found.type !== CODE_TYPE) return null;
  if (madeByOf(found) !== null || outputMakersOf(tree).has(id)) return "made";
  if (!found.parent_id) return "prompt";
  const parent = all.find((candidate) => candidate.id === found.parent_id);
  return parent?.type === MANUAL_STEP_TYPE ? "manual" : "sent";
}

/** What a window and a tile call it: only a code prompt is a step, and says so. */
export const CODE_ROLE_NAME: Record<CodeRole, string> = { prompt: "Code prompt", sent: "Code", made: "Code", manual: "Code" };
