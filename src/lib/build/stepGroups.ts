/**
 * SW-02: a step is a group (README Decisions 1 to 3, 15). One instruction sent to the session's harness, with the tiles sent
 * with it and the tiles that came back from it. Every tile stays its own tile; this only says which group each belongs to and
 * its number in it. Pure, worked out from the stored nodes when it is read (Decision 13): nothing here is stored.
 *
 * Order inside a group (Decision 2): the instruction (n.1), then the tiles sent with it (its nested tiles in their stored order,
 * then, for a prompt, its attachments in the order of its inputs), then its outputs (the files it made, then the Results that
 * name it). `buildSteps` numbers the nested tiles the same way (`readStep`), so each piece has one number and never two.
 * A step with nothing sent with it and no outputs is a group of one and keeps its single number.
 */

import { ROUTE_VIEW_COPY } from "./routeView";
import { buildStepsBare, CODE_TYPE, FILE_TYPE, kindOfNode, madeByOf, RESULT_TYPE, stepLabel, stepTitle, usesOf, type Step, type StepKind } from "./graph";
import type { NodeTree } from "./types";

/** What a piece is to its group. */
export type GroupRole = "instruction" | "sent" | "output";

/** What a piece is: a step's own kind, an attachment of a prompt, a file a step made, or a Result. */
export type GroupPieceKind = StepKind | "attachment" | "made" | "result";

export interface GroupPiece {
  id: string;
  /** "3" for a group of one, else "3.1" for the instruction, "3.2" and on for the rest. */
  number: string;
  role: GroupRole;
  kind: GroupPieceKind;
  name: string;
}

export interface StepGroup {
  /** The instruction's node id: the group is named by it. */
  id: string;
  /** "3": what the group's head shows. */
  number: string;
  kind: StepKind;
  sessionId: string | null;
  /** The instruction first, then what was sent with it, then its outputs. */
  pieces: GroupPiece[];
}

/** README Decision 3: a manual step and a check stay steps of their own. A check keeps the test files it was run on (CA-05 P7). */
export const NEVER_GROUPED: ReadonlySet<StepKind> = new Set<StepKind>(["manual"]);

const sub = (number: string, at: number): string => `${number}.${at}`;

const flatNodes = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatNodes(node.children ?? [])]);

const titleOf = (node: NodeTree): string => {
  const payload = node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {};
  const named = [node.title, payload.title, node.type === CODE_TYPE ? payload.filename : undefined, payload.summary, payload.url].find((value) => typeof value === "string" && value.trim());
  return (named as string | undefined)?.trim() ?? "Untitled";
};

/** The groups of steps already read by `buildSteps`, with the outputs read from `tree`. */
export function stepGroupsOf(steps: readonly Step[], tree: readonly NodeTree[]): StepGroup[] {
  const nodes = flatNodes(tree);
  const madeBy = new Map<string, NodeTree[]>();
  const results = new Map<string, NodeTree[]>();
  for (const node of nodes) {
    // SW-05 Part 3: `made_by` on an agent, team, retrieval or decision makes it Built in this session, not an output: only a File is.
    // WD-11 (Decision 20): code a step made is its output like a file, numbered after what was sent with it.
    const maker = node.parent_id === null && (node.type === FILE_TYPE || node.type === CODE_TYPE) ? madeByOf(node) : null;
    if (maker) madeBy.set(maker, [...(madeBy.get(maker) ?? []), node]);
    if (node.type !== RESULT_TYPE) continue;
    const from = usesOf(node).find((use) => use.kind === "output")?.node_id;
    if (from) results.set(from, [...(results.get(from) ?? []), node]);
  }
  const byPosition = (list: NodeTree[]) => [...list].sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
  return steps.map((step) => {
    const rest: Omit<GroupPiece, "number">[] = [];
    // WD-11 (Decision 19): a manual step groups nothing but the code written by hand inside it, "6.1 · Code".
    const manualCode = step.kind === "manual" ? (step.sentWith ?? []).filter((tile) => tile.kind === "code") : [];
    for (const tile of manualCode) rest.push({ id: tile.id, role: "sent", kind: tile.kind, name: stepTitle(tile) });
    if (!NEVER_GROUPED.has(step.kind)) {
      for (const tile of step.sentWith ?? []) rest.push({ id: tile.id, role: "sent", kind: tile.kind, name: stepTitle(tile) });
      for (const attachment of step.attachments ?? []) rest.push({ id: attachment.id, role: "sent", kind: "attachment", name: attachment.name });
      for (const file of byPosition(madeBy.get(step.id) ?? [])) rest.push({ id: file.id, role: "output", kind: "made", name: titleOf(file) });
      for (const result of byPosition(results.get(step.id) ?? [])) rest.push({ id: result.id, role: "output", kind: "result", name: titleOf(result) });
    }
    const alone = rest.length === 0;
    // A manual step has no instruction to number: it keeps its own number and its code is 6.1, 6.2.
    const manual = step.kind === "manual";
    const head: GroupPiece = { id: step.id, number: alone || manual ? step.number : sub(step.number, 1), role: "instruction", kind: step.kind, name: stepTitle(step) };
    return {
      id: step.id,
      number: step.number,
      kind: step.kind,
      sessionId: step.sessionId,
      pieces: [head, ...rest.map((piece, i) => ({ ...piece, number: sub(step.number, i + (manual ? 1 : 2)) }))],
    };
  });
}

/** Every top-level step of the build as a group. */
export function stepGroups(tree: readonly NodeTree[]): StepGroup[] {
  return stepGroupsOf(buildStepsBare(tree), tree);
}

/** Each piece's place: its group and its own number. The instruction of a group of one is the group's number. */
export function groupPlaces(groups: readonly StepGroup[]): Map<string, { group: StepGroup; piece: GroupPiece }> {
  const out = new Map<string, { group: StepGroup; piece: GroupPiece }>();
  for (const group of groups) for (const piece of group.pieces) out.set(piece.id, { group, piece });
  return out;
}

/** The number a piece is called by: the group's own for its instruction, "3.2" for a piece inside. */
export const shownNumberOf = (place: { group: StepGroup; piece: GroupPiece }): string => (place.piece.role === "instruction" ? place.group.number : place.piece.number);

/** The number of the step a piece inside it is part of: "2" for "2.3", "2.2" for "2.2.2"; null for a number with no dot. */
export const parentNumberOf = (number: string): string | null => (number.includes(".") ? number.slice(0, number.lastIndexOf(".")) : null);

/** SW-02's words. README Decision 10: "Part of Step 3", for a piece inside a group. */
export const STEP_GROUP_COPY = {
  partOf: (number: string) => `Part of ${stepLabel(number)}`,
  /** SW-03a P6: a tile's window opened from its address goes back to its step's window. */
  backTo: (number: string) => `Back to ${stepLabel(number)}`,
  /** LC-02 (README Decision 3): the heading over a step's attached items is their count, and names no step: the step is already said. */
  attached: (n: number) => `${n} attached`,
  /** A check's files are the cases it was run on, not tiles sent with an instruction: they keep their numbers (Decision 15). */
  testCases: "Test cases",
  output: "Output",
  /** LC-02: the heading over a step's outputs: "Output" for one, "2 outputs" for more. */
  outputsHeading: (n: number) => (n === 1 ? "Output" : `${n} outputs`),
  /** A file sent with a prompt (an attachment), as its tile names it. */
  file: "File",
  sentWithStep: (number: string) => `Send with ${stepLabel(number)}`,
  sendSeparately: "Send separately",
  nowSentWith: (number: string) => `Sent with ${stepLabel(number)}`,
  nowSeparate: "Sent separately",
} as const;

/** What the tiles inside a step are called: a check's are its test cases; anything else's were sent with it. */
export const insideLabelOf = (step: Pick<Step, "kind">, count: number, subagents = 0): string => {
  if (step.kind === "check") return STEP_GROUP_COPY.testCases;
  // RT-08: a subagent worked inside the step; it was not attached to it.
  return [count > subagents ? STEP_GROUP_COPY.attached(count - subagents) : null, subagents > 0 ? ROUTE_VIEW_COPY.count(subagents) : null].filter(Boolean).join(" · ") || STEP_GROUP_COPY.attached(count);
};

/** A file a step made, as the List draws it under the step: its number in the group and its name. */
export interface GroupOutput {
  id: string;
  number: string;
  name: string;
}

/** The files each step made, by the step's id, numbered after what was sent with it (SW-02 P2). Results stay at the List's foot. */
export function groupOutputs(groups: readonly StepGroup[]): Record<string, GroupOutput[]> {
  const out: Record<string, GroupOutput[]> = {};
  for (const group of groups) {
    const made = group.pieces.filter((piece) => piece.kind === "made");
    if (made.length > 0) out[group.id] = made.map((piece) => ({ id: piece.id, number: piece.number, name: piece.name }));
  }
  return out;
}

/** The same from the steps and the build's files (the build page has its files, not its tree), in the files' order. */
export function outputsOfFiles(steps: readonly Step[], files: readonly { id: string; name: string; madeBy?: string | null }[]): Record<string, GroupOutput[]> {
  const out: Record<string, GroupOutput[]> = {};
  for (const step of steps) {
    if (NEVER_GROUPED.has(step.kind)) continue;
    const made = files.filter((file) => file.madeBy === step.id);
    if (made.length === 0) continue;
    const before = 1 + (step.sentWith?.length ?? 0) + (step.attachments?.length ?? 0);
    out[step.id] = made.map((file, i) => ({ id: file.id, number: sub(step.number, before + i + 1), name: file.name }));
  }
  return out;
}

/**
 * SW-02 P3: "Sent together" on two or more chosen tiles of one session, offered when exactly one of them is a prompt: the others
 * go inside it, in the order given. Null when it is not offered: fewer than two, a tile that is not a top-level step, more than one
 * session, not exactly one prompt, or a tile the prompt cannot hold (`canNest`, `nestRefusal`'s answer).
 */
export function sentTogetherOf(
  steps: readonly Step[],
  ids: readonly string[],
  sessionOf: (step: Step) => string | null,
  canNest: (id: string, parentId: string) => boolean,
): { head: string; others: string[] } | null {
  if (ids.length < 2) return null;
  const chosen = ids.map((id) => steps.find((step) => step.id === id));
  if (chosen.some((step) => !step)) return null;
  const tiles = chosen as Step[];
  const sessions = new Set(tiles.map(sessionOf));
  if (sessions.size !== 1) return null;
  const prompts = tiles.filter((step) => step.kind === "prompt");
  if (prompts.length !== 1) return null;
  const head = prompts[0].id;
  const others = tiles.filter((step) => step.id !== head).map((step) => step.id);
  return others.every((id) => canNest(id, head)) ? { head, others } : null;
}

/**
 * SW-03 P1: what a compact tile counts of a group read from flat rows (a feed card's nodes, which hold no tree): the tiles nested in
 * the step and the files that name it as their maker. An agent's prompts and a team's agents are pieces of their own step, not sent
 * with it, and a manual step or a check groups nothing, so those count none. A prompt's attachments are in its payload, which the
 * rows do not carry: they are not counted here.
 */
export function groupCountsOfRows(rows: readonly { id: string; parent_id: string | null; type: string; made_by?: string | null; payload?: unknown }[], step: { id: string; type: string; payload?: unknown }): { sent: number; outputs: number } {
  const kind = kindOfNode(step);
  const holds = kind !== undefined && !NEVER_GROUPED.has(kind) && kind !== "check" && kind !== "agent" && kind !== "team";
  return {
    // WD-11: a manual step holds code only, so it counts the code inside it.
    sent: holds ? rows.filter((row) => row.parent_id === step.id).length : kind === "manual" ? rows.filter((row) => row.parent_id === step.id && row.type === CODE_TYPE).length : 0,
    // SW-05: only a file a step made is its output; a piece built in the session with `made_by` is not counted here.
    outputs: kind !== undefined && !NEVER_GROUPED.has(kind) ? rows.filter((row) => row.made_by === step.id && (row.type === FILE_TYPE || row.type === CODE_TYPE)).length : 0,
  };
}

/**
 * SW-03 P2, SW-03a P4: a step, then its tiles indented under it ("Step 2", "    Step 2.4 · routing-plan.md"). The comment's output
 * picker and the OpenBuilds attach picker list steps with it, so a tile is always read under its step the same way.
 */
export const outputChoiceLabel = (view: { name: string; badge: string; title: string | null }): string => {
  const words = view.title ? `${view.name} · ${view.title}` : view.name;
  return parentNumberOf(view.badge) ? `\u00a0\u00a0\u00a0\u00a0${words}` : words;
};

/**
 * SW-03a P4: a tile nested in a top-level step, numbered in its group from stored rows alone ("2.3"): the step's place among the
 * top-level steps, then the tile's place among the step's nested tiles in their order, after the instruction (n.1). Null for a
 * top-level step, or a row whose step is not among `tops`. Attachments, which live in a prompt's payload, are not rows here.
 */
export function nestedNumberOf(rows: readonly { id: string; parent_id: string | null; position: number | null }[], tops: readonly { id: string }[], id: string): { number: string; parent: string } | null {
  const row = rows.find((candidate) => candidate.id === id);
  if (!row?.parent_id) return null;
  const at = tops.findIndex((top) => top.id === row.parent_id);
  if (at < 0) return null;
  const siblings = rows.filter((candidate) => candidate.parent_id === row.parent_id).sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
  const parent = String(at + 1);
  return { number: `${parent}.${siblings.findIndex((candidate) => candidate.id === id) + 2}`, parent };
}

/** SW-03a P5: the ids a step's foot counts: the step and, for an instruction, every tile of its group. A tile inside a step, itself. */
export function groupCountIds(step: Step, outputs?: Readonly<Record<string, readonly GroupOutput[]>>): string[] {
  if (step.inside) return [step.id];
  const sent = (list: readonly Step[]): string[] => list.flatMap((tile) => [tile.id, ...sent(tile.sentWith ?? [])]);
  return [step.id, ...sent(step.sentWith ?? []), ...(step.attachments ?? []).map((attachment) => attachment.id), ...(outputs?.[step.id] ?? []).map((output) => output.id)];
}
