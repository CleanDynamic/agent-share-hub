/* LP-04: what a link's parts are, in the build as it stands. PURE. A step by its number ("Step 14"), a piece inside one by its own number
   or, when it is something the step made, by its name; a session by its number; a setup by its name and version. A part the build no
   longer has is not found, and its link says so (`LINK_SENTENCE_COPY.removed`). */

import type { BuildLinkPart } from "./buildLinks";
import { chainOf } from "./definitionVersions";
import { groupKey, stepTitle, type SessionGroup, type Step } from "./graph";
import type { LinkNames } from "./linkSentences";
import type { BuiltPiece } from "./placement";
import type { EdgeContext } from "./stepEdges";
import type { GroupOutput } from "./stepGroups";

/** "Step 14"; "14.2" for a piece inside one. */
export const stepWord = (number: string): string => (number.includes(".") ? number : `Step ${number}`);

export interface LinkPiece {
  id: string;
  /** The step or subagent; absent for something a step made that is no step of its own. */
  step?: Step;
  made?: GroupOutput;
  /** The top-level step it is in, or itself: what it was made in, for a setup. Null for a setup nothing says who made. */
  home: Step | null;
  number: string;
}

export interface LinkPieces {
  /** Every piece, in the build's order. */
  all: readonly LinkPiece[];
  piece: (id: string) => LinkPiece | null;
  session: (key: string) => SessionGroup | null;
  /** The session a top-level step is in. */
  sessionOf: (stepId: string) => SessionGroup | null;
  /** Every agent of the build a step can start from, in order. */
  setups: readonly Step[];
  /** The pieces that hold a link's design (`Step.defines`), one a file: the newest version. */
  definers: (linkId: string) => LinkPiece[];
  nameOf: LinkNames;
}

/** `built`: the agents and the rest made in a session, which stand in no step (`builtBySession`). */
export function linkPiecesOf({ built = [], ...ctx }: Pick<EdgeContext, "steps" | "outputs" | "groups"> & { built?: readonly BuiltPiece[] }): LinkPieces {
  const pieces = new Map<string, LinkPiece>();
  const walk = (step: Step, home: Step) => {
    if (!pieces.has(step.id)) pieces.set(step.id, { id: step.id, step, home, number: step.number });
    for (const inside of [...step.children, ...(step.sentWith ?? [])]) walk(inside, home);
  };
  for (const step of ctx.steps) walk(step, step);
  for (const [stepId, outputs] of Object.entries(ctx.outputs ?? {})) {
    const home = pieces.get(stepId)?.home;
    if (home) for (const made of outputs) pieces.set(made.id, { id: made.id, made, home, number: made.number, ...(made.step ? { step: made.step } : pieces.get(made.id)?.step ? { step: pieces.get(made.id)?.step } : null) });
  }
  for (const { step, madeBy } of built) if (!pieces.has(step.id)) pieces.set(step.id, { id: step.id, step, home: (madeBy && pieces.get(madeBy.id)?.home) || null, number: step.number });
  const setups = [...pieces.values()].flatMap(({ step }) => (step?.kind === "agent" && !step.subagent ? [step] : []));
  const sessions = new Map<string, SessionGroup>();
  const placed = new Map<string, SessionGroup>();
  const homes = new Map(ctx.steps.map((step) => [step.number, step.id]));
  for (const group of ctx.groups ?? []) {
    if (!group.implicit) sessions.set(groupKey(group), group);
    for (const number of group.stepNumbers) {
      const id = homes.get(number);
      if (id) placed.set(id, group);
    }
  }
  const piece = (id: string) => pieces.get(id) ?? null;
  const session = (key: string) => sessions.get(key) ?? null;
  const nameOf = (part: BuildLinkPart): string | null => {
    if (part.type === "session") return session(part.key) ? `Session ${session(part.key)?.number}` : null;
    if (part.type !== "step" && part.type !== "agent") return null;
    const found = piece(part.node);
    if (!found) return null;
    if (part.type === "agent") return setupName(found, part.version);
    return found.made ? found.made.name : stepWord(found.number);
  };
  const definers = (linkId: string): LinkPiece[] => {
    const files = new Map<string, LinkPiece>();
    // Every version of a file starts its chain at the same id.
    for (const found of pieces.values()) {
      if (!found.step?.defines?.includes(linkId)) continue;
      const chain = chainOf(found.step);
      const held = files.get(chain[0]);
      if (!held || chainOf(held.step).length <= chain.length) files.set(chain[0], found);
    }
    return [...files.values()];
  };
  return { all: [...pieces.values()], piece, session, definers, sessionOf: (id) => placed.get(id) ?? null, setups, nameOf };
}

/** "Issue reader v1": a setup in the version a link names, or the one it is at. */
export function setupName(found: LinkPiece, version?: string): string {
  const name = found.step ? stepTitle(found.step) : (found.made?.name ?? found.number);
  return `${name} v${version ?? found.step?.version ?? 1}`;
}
