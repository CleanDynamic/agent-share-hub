/**
 * SW-02: a step is a group (README Decisions 1 to 3, 15). One instruction sent to the session's harness, with the tiles sent
 * with it and the tiles that came back from it. Every tile stays its own tile; this only says which group each belongs to and
 * its number in it. Pure, worked out from the stored nodes when it is read (Decision 13): nothing here is stored.
 *
 * TR-02 (tile rule Decision 2, which replaces SW-02's): the instruction is the step and is numbered n. The pieces inside it are n.1,
 * n.2 and on: the tiles sent with it (its nested tiles in their stored order, then, for a prompt, its attachments in the order of its
 * inputs), then what came back (its subagents and the files, code, commands and text it made, in the order recorded; `insideOrder` says
 * where the subagents stand when no order was), then the Results that name it.
 * `buildSteps` numbers the nested tiles by the same sort (`readStep`), so each piece has one number and never two. An agent's prompts and
 * a team's agents keep n.1 and on as they always have, so what an agent or team made is numbered after them.
 */

import { ROUTE_VIEW_COPY } from "./routeView";
import { buildStepsBare, CODE_TYPE, kindOfNode, makersOf, OUTPUT_TYPES, RESULT_TYPE, stepLabel, stepTitle, TEXT_TYPE, usesOf, type Step, type StepKind } from "./graph";
import { laterVersionsOf } from "./codeVersions";
import { insideOrder } from "./insideOrder";
import { outputEyebrowOf, outputNameOf } from "./outputKind";
import { textFactsOf } from "./textFacts";
import type { BuildNode, NodeTree } from "./types";

/** What a piece is to its group. */
export type GroupRole = "instruction" | "sent" | "output";

/** What a piece is: a step's own kind, an attachment of a prompt, something a step made (a file, code, a command or text), or a Result. */
export type GroupPieceKind = StepKind | "attachment" | "made" | "result";

export interface GroupPiece {
  id: string;
  /** "3" for the instruction, "3.1" and on for the rest. */
  number: string;
  role: GroupRole;
  kind: GroupPieceKind;
  name: string;
  /** TR-02: the line over a piece the step made: "Code · TypeScript · 84 lines". */
  eyebrow?: string;
  /** TR-04: the newest version made after this one, when the piece changed later: its id and number ("5.2"). */
  later?: LaterVersion;
}

/** TR-04: a later version of a piece. */
export interface LaterVersion {
  id: string;
  number: string;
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

/** SW README Decision 3: nothing is sent with a manual step but the code written by hand in it. TR-02: what came back from it is inside it like any step's. */
export const NEVER_GROUPED: ReadonlySet<StepKind> = new Set<StepKind>(["manual"]);

const sub = (number: string, at: number): string => `${number}.${at}`;

const flatNodes = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatNodes(node.children ?? [])]);

const titleOf = (node: NodeTree): string => {
  const payload = node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {};
  const named = [node.title, payload.title, node.type === CODE_TYPE ? payload.filename : undefined, outputNameOf(node), payload.summary, payload.url].find((value) => typeof value === "string" && value.trim());
  return (named as string | undefined)?.trim() ?? "Untitled";
};

/** How many numbers of a step are taken before what was sent with it: an agent's instructions and prompts, a team's agents. */
const childrenBefore = (step: Pick<Step, "kind" | "children">): number => (step.kind === "agent" || step.kind === "team" ? step.children.length : 0);

/**
 * The number of a prompt's attachment, by its place among them: after the tiles nested in the prompt, and after its subagents too
 * unless they are numbered among what came back. "" in a step with no number.
 */
export const attachmentNumberOf = (step: Pick<Step, "number" | "sentWith" | "backTogether">, at: number): string => (step.number ? sub(step.number, sentTilesOf(step) + at + 1) : "");

/** How many of a step's nested tiles are numbered before its attachments. */
export const sentTilesOf = (step: Pick<Step, "sentWith" | "backTogether">): number => (step.sentWith ?? []).filter((tile) => !(step.backTogether && tile.subagent)).length;

/** The groups of steps already read by `buildSteps`, with the outputs read from `tree`. */
export function stepGroupsOf(steps: readonly Step[], tree: readonly NodeTree[]): StepGroup[] {
  const nodes = flatNodes(tree);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const madeBy = new Map<string, NodeTree[]>();
  const results = new Map<string, NodeTree[]>();
  const makers = makersOf(tree);
  for (const node of nodes) {
    // SW-05 Part 3: `made_by` on an agent, team, retrieval or decision makes it Made in this session, not an output. TR-02: files,
    // code, commands and text are (`makersOf`).
    const maker = makers.get(node.id);
    if (maker) madeBy.set(maker, [...(madeBy.get(maker) ?? []), node]);
    if (node.type !== RESULT_TYPE) continue;
    const from = usesOf(node).find((use) => use.kind === "output")?.node_id;
    const at = from ? (makers.get(from) ?? from) : null;
    if (at) results.set(at, [...(results.get(at) ?? []), node]);
  }
  const byPosition = (list: NodeTree[]) => [...list].sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
  const groups = steps.map((step): StepGroup => {
    type Piece = Omit<GroupPiece, "number">;
    const sentPiece = (tile: Step): Piece => ({ id: tile.id, role: "sent", kind: tile.kind, name: stepTitle(tile) });
    const grouped = !NEVER_GROUPED.has(step.kind);
    // WD-11 (Decision 19): a manual step groups nothing but the code written by hand inside it, "6.1 · Code".
    const manualCode = step.kind === "manual" ? (step.sentWith ?? []).filter((tile) => tile.kind === "code") : [];
    const sent = grouped ? (step.sentWith ?? []) : manualCode;
    const rest: Piece[] = insideOrder<Piece>(
      {
        tiles: sent.filter((tile) => !tile.subagent).map(sentPiece),
        subagents: sent.filter((tile) => tile.subagent).map(sentPiece),
        attached: grouped ? (step.attachments ?? []).map((attachment) => ({ id: attachment.id, role: "sent", kind: "attachment", name: attachment.name })) : [],
        made: (madeBy.get(step.id) ?? []).map((made) => ({ id: made.id, role: "output", kind: "made", name: titleOf(made), eyebrow: outputEyebrowOf(made) })),
      },
      (piece) => nodeById.get(piece.id),
    );
    if (grouped) for (const result of byPosition(results.get(step.id) ?? [])) rest.push({ id: result.id, role: "output", kind: "result", name: titleOf(result) });
    const head: GroupPiece = { id: step.id, number: step.number, role: "instruction", kind: step.kind, name: stepTitle(step) };
    const before = childrenBefore(step);
    return {
      id: step.id,
      number: step.number,
      kind: step.kind,
      sessionId: step.sessionId,
      pieces: [head, ...rest.map((piece, i) => ({ ...piece, number: sub(step.number, before + i + 1) }))],
    };
  });
  // TR-04: a piece that changed later says which piece it became.
  const all = groups.flatMap((group) => group.pieces);
  const numberOf = new Map(all.map((piece) => [piece.id, piece.number]));
  const later = laterVersionsOf(tree, all.map((piece) => piece.id));
  for (const piece of all) {
    const id = later.get(piece.id);
    if (id) piece.later = { id, number: numberOf.get(id) as string };
  }
  // TR-06: a revision of a plan says which plan, by that plan's number: "Plan · Revision of 4.1".
  const texts = new Map(nodes.filter((node) => node.type === TEXT_TYPE).map((node) => [node.id, node]));
  for (const piece of all) {
    const node = texts.get(piece.id);
    const earlier = node ? textFactsOf(node.payload).plan?.revisionOf : null;
    if (node && earlier && earlier !== node.id && texts.has(earlier) && numberOf.has(earlier)) piece.eyebrow = outputEyebrowOf(node, numberOf.get(earlier));
  }
  return groups;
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

/** The number a piece is called by: "3" for the instruction, "3.2" for a piece inside. */
export const shownNumberOf = (place: { group: StepGroup; piece: GroupPiece }): string => place.piece.number;

/** The number of the step a piece inside it is part of: "2" for "2.3", "2.2" for "2.2.2"; null for a number with no dot. */
export const parentNumberOf = (number: string): string | null => (number.includes(".") ? number.slice(0, number.lastIndexOf(".")) : null);

/** TR-03: where a step or a piece is, said one way everywhere one is quoted, attached, saved or listed: "Step 4 · Prompt", "4.2 · Code · Step 4". */
export const placeNameOf = (number: string, kind: string): string => {
  const parent = parentNumberOf(number);
  return parent ? [number, kind, stepLabel(parent)].join(" · ") : [stepLabel(number), kind].join(" · ");
};

/** SW-02's words. TR-02: a piece's place is its step, "4.2 · Code · Step 4". */
export const STEP_GROUP_COPY = {
  partOf: (number: string) => stepLabel(number),
  /** SW-03a P6: a tile's window opened from its address goes back to its step's window. */
  backTo: (number: string) => `Back to ${stepLabel(number)}`,
  /** LC-02 (README Decision 3): the heading over a step's attached items is their count, and names no step: the step is already said. */
  attached: (n: number) => `${n} attached`,
  /** A check's files are the cases it was run on, not tiles sent with an instruction: they keep their numbers (Decision 15). */
  testCases: "Test cases",
  /** LC-02, TR-12: the heading over a step's outputs is their count, as the attached items' is: "1 output". */
  outputsHeading: (n: number) => `${n} ${n === 1 ? "output" : "outputs"}`,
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

/** A piece a step made, as the List draws it inside the step: its number, its name and the line over it. */
export interface GroupOutput {
  id: string;
  number: string;
  name: string;
  /** TR-02: "Code · TypeScript · 84 lines". Absent where only a file's name is known. */
  eyebrow?: string;
  /** TR-04: the newest version made after this one, when there is one. */
  later?: LaterVersion;
  /** TR-03: the piece itself, read as a step is, where the page has the build's nodes: its tile is then a full card. Absent: its number, kind and name. */
  step?: Step;
}

/** What a step came back with, its subagents among its outputs, in the order they are numbered. Its outputs alone where its subagents stand apart. */
export function cameBackOf<T extends { number: string }>(step: Pick<Step, "sentWith" | "backTogether">, outputs: readonly T[]): (T | Step)[] {
  if (!step.backTogether) return [...outputs];
  const at = (one: { number: string }) => Number(one.number.slice(one.number.lastIndexOf(".") + 1));
  return [...(step.sentWith ?? []).filter((tile) => tile.subagent), ...outputs].sort((a, b) => at(a) - at(b));
}

/** What each step made, by the step's id, numbered after what was sent with it (SW-02 P2). Results stay at the List's foot. `pieces` gives each its own step (`madeOutputs`). */
export function groupOutputs(groups: readonly StepGroup[], pieces?: ReadonlyMap<string, Step>): Record<string, GroupOutput[]> {
  const out: Record<string, GroupOutput[]> = {};
  for (const group of groups) {
    const made = group.pieces.filter((piece) => piece.kind === "made");
    if (made.length > 0) out[group.id] = made.map((piece) => ({ id: piece.id, number: piece.number, name: piece.name, ...(piece.eyebrow ? { eyebrow: piece.eyebrow } : null), ...(piece.later ? { later: piece.later } : null), ...(pieces?.has(piece.id) ? { step: pieces.get(piece.id) as Step } : null) }));
  }
  return out;
}

/**
 * The same from the steps and the build's files, in the files' order, where a page has its files and not its tree (the map). A file
 * that carries its `number` (`groupOutputs`) shows it, so a command drawn before it in the List is not counted twice or skipped.
 */
export function outputsOfFiles(steps: readonly Step[], files: readonly { id: string; name: string; madeBy?: string | null; number?: string | null }[]): Record<string, GroupOutput[]> {
  const out: Record<string, GroupOutput[]> = {};
  for (const step of steps) {
    const made = files.filter((file) => file.madeBy === step.id);
    if (made.length === 0) continue;
    const before = childrenBefore(step) + (step.sentWith?.length ?? 0) + (step.attachments?.length ?? 0);
    out[step.id] = made.map((file, i) => ({ id: file.id, number: file.number ?? sub(step.number, before + i + 1), name: file.name }));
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
 * the step and the pieces it made (`makersOf`). An agent's prompts and a team's agents are pieces of their own step, not sent
 * with it, and nothing is sent with a manual step but its code or with a check, so those count none. A prompt's attachments are in its payload, which the
 * rows do not carry: they are not counted here.
 */
export function groupCountsOfRows(rows: readonly (Pick<BuildNode, "id" | "parent_id" | "type"> & { position?: number | null; payload?: unknown; source_ref?: unknown })[], step: { id: string; type: string; payload?: unknown }): { sent: number; outputs: number } {
  const kind = kindOfNode(step);
  const makers = makersOf(rows);
  const holds = kind !== undefined && !NEVER_GROUPED.has(kind) && kind !== "check" && kind !== "agent" && kind !== "team";
  return {
    // WD-11: a manual step holds code only, so it counts the code inside it.
    sent: holds ? rows.filter((row) => row.parent_id === step.id && !makers.has(row.id)).length : kind === "manual" ? rows.filter((row) => row.parent_id === step.id && row.type === CODE_TYPE).length : 0,
    // SW-05: a piece built in the session with `made_by` is not an output. TR-02: files, code, commands and text are (`makersOf`).
    outputs: kind !== undefined ? rows.filter((row) => OUTPUT_TYPES.has(row.type) && makers.get(row.id) === step.id).length : 0,
  };
}

/**
 * SW-03 P2, SW-03a P4: a step, then its tiles indented under it ("Step 2", "    Step 2.3 · routing-plan.md"). The comment's output
 * picker and the OpenBuilds attach picker list steps with it, so a tile is always read under its step the same way.
 */
export const outputChoiceLabel = (view: { name: string; badge: string; title: string | null }): string => {
  const words = view.title ? `${view.name} · ${view.title}` : view.name;
  return parentNumberOf(view.badge) ? `\u00a0\u00a0\u00a0\u00a0${words}` : words;
};

/** SW-03a P5: the ids a step's foot counts: the step and, for an instruction, every tile of its group. A tile inside a step, itself. */
export function groupCountIds(step: Step, outputs?: Readonly<Record<string, readonly GroupOutput[]>>): string[] {
  if (step.inside) return [step.id];
  const sent = (list: readonly Step[]): string[] => list.flatMap((tile) => [tile.id, ...sent(tile.sentWith ?? [])]);
  return [step.id, ...sent(step.sentWith ?? []), ...(step.attachments ?? []).map((attachment) => attachment.id), ...(outputs?.[step.id] ?? []).map((output) => output.id)];
}
