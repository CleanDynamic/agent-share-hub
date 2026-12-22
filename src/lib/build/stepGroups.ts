/**
 * SW-02: a step is a group (README Decisions 1 to 3, 15). One instruction sent to the session's harness, with the tiles sent
 * with it and the tiles that came back from it. Every tile stays its own tile; this only says which group each belongs to and
 * its number in it. Pure, worked out from the stored nodes when it is read (Decision 13): nothing here is stored.
 *
 * TR-02 (tile rule, Decision 2): the step is n and its instruction has no second number. Its pieces are n.1, n.2 and on: the tiles sent
 * with it (its nested tiles in their stored order, then, for a prompt, its attachments in the order of its inputs), then what it made
 * (`Step.made`, in recorded order), then the Results that name it. `buildSteps` numbers the pieces the same way, so each has one number.
 */

import { ROUTE_VIEW_COPY } from "./routeView";
import { buildStepsBare, CODE_TYPE, COMMAND_TYPE, FILE_TYPE, kindOfNode, piecesBeforeMade, RESULT_TYPE, stepLabel, stepTitle, TEXT_TYPE, usesOf, type Step, type StepKind } from "./graph";
import { nestNodes } from "./nodes";
import type { BuildNode, NodeTree } from "./types";

/** What a piece is to its group. */
export type GroupRole = "instruction" | "sent" | "output";

/** What a piece is: a step's own kind, an attachment of a prompt, a file a step made, or a Result. */
export type GroupPieceKind = StepKind | "attachment" | "made" | "result";

export interface GroupPiece {
  id: string;
  /** "3" for the instruction, "3.1" and on for the pieces inside its step. */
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

/** README Decision 3: a manual step and a check stay steps of their own. TR-02: what one made still sits inside it. A check keeps the test files it was run on (CA-05 P7). */
export const NEVER_GROUPED: ReadonlySet<StepKind> = new Set<StepKind>(["manual"]);

const sub = (number: string, at: number): string => `${number}.${at}`;

const flatNodes = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatNodes(node.children ?? [])]);

const titleOf = (node: NodeTree): string => {
  const payload = node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {};
  const named = [node.title, payload.title, node.type === CODE_TYPE ? payload.filename : undefined, payload.summary, payload.url].find((value) => typeof value === "string" && value.trim());
  return (named as string | undefined)?.trim() ?? "Untitled";
};

/** The number of the `index`th file attached to a prompt: after the tiles nested in it. "" for a step with no number. */
export const attachmentNumberOf = (step: Pick<Step, "number" | "sentWith">, index: number): string => (step.number ? sub(step.number, (step.sentWith?.length ?? 0) + index + 1) : "");

/** The groups of steps already read by `buildSteps`, with the outputs read from `tree`. */
export function stepGroupsOf(steps: readonly Step[], tree: readonly NodeTree[]): StepGroup[] {
  const results = new Map<string, NodeTree[]>();
  for (const node of flatNodes(tree)) {
    if (node.type !== RESULT_TYPE) continue;
    const from = usesOf(node).find((use) => use.kind === "output")?.node_id;
    if (from) results.set(from, [...(results.get(from) ?? []), node]);
  }
  const byPosition = (list: NodeTree[]) => [...list].sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
  return steps.map((step) => {
    const rest: GroupPiece[] = [];
    const at = (place: number): string => sub(step.number, place);
    // WD-11 (Decision 19): of what sits in a manual step, only the code written by hand is its piece, "6.1 · Code".
    const sent = NEVER_GROUPED.has(step.kind) ? (step.sentWith ?? []).filter((tile) => tile.kind === "code") : (step.sentWith ?? []);
    for (const tile of sent) rest.push({ id: tile.id, number: tile.number, role: "sent", kind: tile.kind, name: stepTitle(tile) });
    (step.attachments ?? []).forEach((attachment, i) => rest.push({ id: attachment.id, number: attachmentNumberOf(step, i), role: "sent", kind: "attachment", name: attachment.name }));
    // SW-05 Part 3: `made_by` on an agent, team, retrieval or decision makes it Made in this session, not an output (`outputMakersOf`).
    for (const piece of step.made ?? []) rest.push({ id: piece.id, number: piece.number, role: "output", kind: "made", name: stepTitle(piece) });
    if (!NEVER_GROUPED.has(step.kind)) byPosition(results.get(step.id) ?? []).forEach((result, i) => rest.push({ id: result.id, number: at(piecesBeforeMade(step) + (step.made?.length ?? 0) + i + 1), role: "output", kind: "result", name: titleOf(result) }));
    const head: GroupPiece = { id: step.id, number: step.number, role: "instruction", kind: step.kind, name: stepTitle(step) };
    return { id: step.id, number: step.number, kind: step.kind, sessionId: step.sessionId, pieces: [head, ...rest] };
  });
}

/** Every top-level step of the build as a group. */
export function stepGroups(tree: readonly NodeTree[]): StepGroup[] {
  return stepGroupsOf(buildStepsBare(tree), tree);
}

/** Each piece's place: its group and its own number. */
export function groupPlaces(groups: readonly StepGroup[]): Map<string, { group: StepGroup; piece: GroupPiece }> {
  const out = new Map<string, { group: StepGroup; piece: GroupPiece }>();
  for (const group of groups) for (const piece of group.pieces) out.set(piece.id, { group, piece });
  return out;
}

/** The number a piece is called by: the group's own for its instruction, "3.2" for a piece inside. */
export const shownNumberOf = (place: { group: StepGroup; piece: GroupPiece }): string => (place.piece.role === "instruction" ? place.group.number : place.piece.number);

/** The number of the step a piece inside it is part of: "2" for "2.3", "2.2" for "2.2.2"; null for a number with no dot. */
export const parentNumberOf = (number: string): string | null => (number.includes(".") ? number.slice(0, number.lastIndexOf(".")) : null);

/** TR-03: where a step or a piece is, everywhere one is quoted, attached, saved or listed: "Step 4 · Prompt", "4.2 · Code · Step 4". */
export const placeNameOf = (number: string, kind: string): string => {
  const parent = parentNumberOf(number);
  return parent ? [number, kind, stepLabel(parent)].join(" · ") : [stepLabel(number), kind].join(" · ");
};

/** SW-02's words. TR-02: "Step 3", the step a piece sits in, after its number and kind ("3.2 · Code · Step 3"). */
export const STEP_GROUP_COPY = {
  partOf: (number: string) => stepLabel(number),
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

/** Something a step made, as the List draws it under the step: its number in the group, its name, and the piece itself (TR-02). */
export interface GroupOutput {
  id: string;
  number: string;
  name: string;
  piece: Step;
}

/** What each step made, by the step's id, numbered after what was sent with it (SW-02 P2). Results stay at the List's foot. */
export function outputsOfSteps(steps: readonly Step[]): Record<string, GroupOutput[]> {
  return Object.fromEntries(steps.flatMap((step) => (step.made?.length ? [[step.id, step.made.map((piece) => ({ id: piece.id, number: piece.number, name: stepTitle(piece), piece }))]] : [])));
}

/* ── TR-02 Part 3: the one count ── */

export interface StepCounts {
  /** Instructions sent to a harness, and what the builder did by hand: the numbered steps. */
  steps: number;
  /** What the steps made. */
  outputs: number;
}

/** How many steps and how many outputs, from steps already read by `buildSteps` (a build's, or one session's). */
export const countsOfSteps = (steps: readonly Pick<Step, "made">[]): StepCounts => ({ steps: steps.length, outputs: steps.reduce((sum, step) => sum + (step.made?.length ?? 0), 0) });

/** The same from the build's nodes. Every place that shows a step count reads this or `countsOfSteps` (tile rule, Decision 4). */
export const stepAndOutputCounts = (tree: readonly NodeTree[]): StepCounts => countsOfSteps(buildStepsBare(tree));

/** TR-02: the number the next piece sent with a step takes: after what it holds, before what it made. */
export const nextSentNumberOf = (step: { number: string } & Partial<Pick<Step, "children" | "sentWith" | "attachments">>): string =>
  `${step.number}.${(step.children?.length ?? 0) + (step.sentWith?.length ?? 0) + (step.attachments?.length ?? 0) + 1}`;

/** The same from a build's stored rows, nested or not (a card's nodes). */
export const stepAndOutputCountsOfRows = (rows: readonly PlaceableRow[]): StepCounts => stepAndOutputCounts(treeOfRows(rows));

export const STEP_COUNT_COPY = {
  steps: (n: number) => `${n} ${n === 1 ? "step" : "steps"}`,
  outputs: (n: number) => `${n} ${n === 1 ? "output" : "outputs"}`,
} as const;

/** "3 steps · 7 outputs"; with no outputs, "3 steps". */
export const stepCountWords = (counts: StepCounts): string => [STEP_COUNT_COPY.steps(counts.steps), counts.outputs > 0 ? STEP_COUNT_COPY.outputs(counts.outputs) : null].filter(Boolean).join(" · ");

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
/* A function, not a set made as the module loads: this module and `graph.ts` read each other. */
const isOutputRow = (type: string): boolean => type === FILE_TYPE || type === CODE_TYPE || type === COMMAND_TYPE || type === TEXT_TYPE;

export function groupCountsOfRows(rows: readonly { id: string; parent_id: string | null; position?: number | null; type: string; made_by?: string | null; payload?: unknown }[], step: { id: string; type: string; payload?: unknown }): { sent: number; outputs: number } {
  const kind = kindOfNode(step);
  const holds = kind !== undefined && !NEVER_GROUPED.has(kind) && kind !== "check" && kind !== "agent" && kind !== "team";
  return {
    // WD-11: a manual step holds code only, so it counts the code inside it.
    sent: holds ? rows.filter((row) => row.parent_id === step.id).length : kind === "manual" ? rows.filter((row) => row.parent_id === step.id && row.type === CODE_TYPE).length : 0,
    // SW-05: only a file, code, command or text a step made is its output; a piece built in the session with `made_by` is not counted.
    outputs: kind !== undefined ? rows.filter((row) => row.parent_id === null && row.made_by === step.id && isOutputRow(row.type)).length : 0,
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

/** A stored row the numbering can read: its place, and at least the payload fields `nodeRows.ts` lists. */
export interface PlaceableRow {
  id: string;
  type: string;
  parent_id?: string | null;
  position?: number | null;
  title?: string | null;
  payload?: unknown;
}

const treeOfRows = (rows: readonly PlaceableRow[]): NodeTree[] => nestNodes(rows.map((row) => ({ note: null, is_gap: false, source_ref: null, ...row, title: row.title ?? null, parent_id: row.parent_id ?? null, position: row.position ?? null, payload: row.payload ?? null })) as unknown as BuildNode[]);

/**
 * SW-03a P4: every piece's number from stored rows alone, with the step it sits in ("2.3" in "2"; null for a step): a feed card, a post
 * and a label read it. TR-02: the rows are read by `buildSteps` itself, so they give the numbers the build page gives.
 */
export function piecePlacesOfRows(rows: readonly PlaceableRow[]): Map<string, { number: string; parent: string | null }> {
  const out = new Map<string, { number: string; parent: string | null }>();
  const add = (step: Step) => {
    out.set(step.id, { number: step.number, parent: parentNumberOf(step.number) });
    (step.attachments ?? []).forEach((attachment, i) => out.set(attachment.id, { number: attachmentNumberOf(step, i), parent: step.number }));
    for (const inner of [...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])]) add(inner);
  };
  buildStepsBare(treeOfRows(rows)).forEach(add);
  return out;
}

/** SW-03a P5: the ids a step's foot counts: the step and, for an instruction, every tile of its group. A tile inside a step, itself. */
export function groupCountIds(step: Step, outputs?: Readonly<Record<string, readonly { id: string }[]>>): string[] {
  if (step.inside) return [step.id];
  const sent = (list: readonly Step[]): string[] => list.flatMap((tile) => [tile.id, ...sent(tile.sentWith ?? [])]);
  return [step.id, ...sent(step.sentWith ?? []), ...(step.attachments ?? []).map((attachment) => attachment.id), ...(outputs?.[step.id] ?? []).map((output) => output.id)];
}
