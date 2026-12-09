/* SW-05a Part 1: a tile let go on a step is not sent with it at once. Three choices: "Send with Step 2", "Add to Session 2 setup"
   (only for a kind that can be setup) and "Its own step". Each is one composer edit with one Undo, announced in the List's live
   region. The setup choice writes the item through `payload.setup`, as `setup.ts` already does; a repository is setup by its Usage
   (README Decision 13), so for one it moves to the top of the build in that session, where its Usage places it on the session. */

import { REPO_SETUP_USAGES, repoUsagesOf, topSteps, type Step } from "./graph";
import type { NodeTree } from "./types";
import { isInstructionsFile, isSkillFile, type SetupKind } from "./setup";

export const DROP_MENU_COPY = {
  label: (name: string) => `Where ${name} goes`,
  sendWith: (step: string) => `Send with Step ${step}`,
  addToSetup: (session: number) => `Add to Session ${session} setup`,
  ownStep: "Its own step",
  sent: (step: string) => `Sent with Step ${step}`,
  added: (session: number) => `Added to Session ${session} setup`,
  made: "Made its own step",
  putBack: (name: string) => `${name} is back where it was.`,
  failed: "Couldn't move the step. Try again.",
} as const;

/** How a tile becomes setup: a setup kind written through `payload.setup`, or a repository placed by its Usage. */
export type SetupChoice = { kind: SetupKind } | { repo: true };

/**
 * Whether a tile can be setup, and how. An instructions file (CLAUDE.md, AGENTS.md), a SKILL.md, an MCP server (a tool tile) or a
 * repository whose Usage is a setup Usage. A dataset, a prompt or any other kind cannot: no choice is shown, not a greyed one. A hook
 * (a rule) is never a tile of the List, so it is never dropped.
 */
export function setupChoiceOf(step: Pick<Step, "kind" | "filename" | "title" | "defaultTitle">, payload?: unknown): SetupChoice | null {
  if (step.kind === "file") {
    const name = step.filename ?? step.title ?? step.defaultTitle ?? "";
    if (isSkillFile(name)) return { kind: "skill" };
    if (isInstructionsFile(name)) return { kind: "instructions" };
    return null;
  }
  if (step.kind === "tool") return { kind: "server" };
  if (step.kind === "repo") {
    const usages = repoUsagesOf({ payload });
    return usages.length > 0 && usages.every((use) => REPO_SETUP_USAGES.has(use)) ? { repo: true } : null;
  }
  return null;
}

export type DropChoice = "send" | "setup" | "own";

/** The choices a drop offers, in order. */
export const dropChoicesOf = (setup: SetupChoice | null): DropChoice[] => (setup ? ["send", "setup", "own"] : ["send", "own"]);

/** A choice to write: the tile, the step it was let go on and the top-level step holding that step, and the session. */
export interface DropWrite {
  id: string;
  parentId: string;
  index: number;
  topId: string;
  choice: DropChoice;
  setup: SetupChoice | null;
  session: { key: string; number: number } | null;
}

export interface DropWriters {
  nest: (id: string, parentId: string | null, index: number) => Promise<unknown>;
  makeSetup: (id: string, session: string, kind: "repo" | SetupKind) => Promise<unknown>;
}

const parentIn = (tree: readonly NodeTree[], id: string): string | null | undefined => {
  for (const node of tree) {
    if (node.id === id) return node.parent_id;
    const inner = node.children?.length ? parentIn(node.children, id) : undefined;
    if (inner !== undefined) return inner;
  }
  return undefined;
};

/**
 * The writes of one choice, in order; the page runs them as one edit (one history step, one Undo). Send: inside the step, where it
 * was let go. Setup: to the top of the build if it is inside a step, then written as the session's setup. Its own step: at the top,
 * just after the step it was let go on.
 */
export async function writeDropChoice(drop: DropWrite, tree: readonly NodeTree[], writers: DropWriters): Promise<void> {
  if (drop.choice === "send") {
    await writers.nest(drop.id, drop.parentId, drop.index);
    return;
  }
  if (drop.choice === "setup") {
    if (!drop.setup || !drop.session) return;
    if (parentIn(tree, drop.id)) await writers.nest(drop.id, null, Number.MAX_SAFE_INTEGER);
    await writers.makeSetup(drop.id, drop.session.key, "repo" in drop.setup ? "repo" : drop.setup.kind);
    return;
  }
  const order = topSteps(tree).filter((node) => node.id !== drop.id);
  await writers.nest(drop.id, null, order.findIndex((node) => node.id === drop.topId) + 1);
}
