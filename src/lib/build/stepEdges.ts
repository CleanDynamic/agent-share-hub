/* WD-04 Part 1: what a step takes in and what it makes, read one way. The tabs on a tile's top and bottom edges (`EdgeTabs`) and
   the Inputs and Outputs of its window are both drawn from `stepEdgesOf`, so a tab and its row can never disagree
   (WD README Decision 7). PURE: steps and names in, rows out; the colour is drawn by the caller from `order`
   (`fileInk(order, theme)`), because it depends on the theme. */

import { sameFileOf } from "./codeReader";
import { groupKey, groupOfStep, KIND_NAME, kindNameOf, stepLabel, stepTitle, untitledName, type SessionGroup, type Step, type Use } from "./graph";
import { MOMENT_MAP_COPY } from "./mapMoments";
import type { GroupOutput, LaterVersion } from "./stepGroups";
import { stepsNote } from "./stepsNote";
import type { RefTarget } from "./thread";

/** The words the sections and rows say, in one place (every string in a `*_COPY` object). */
export const EDGES_COPY = {
  inputs: "Inputs",
  outputs: "Outputs",
  addInput: "Add an input",
  remove: "Remove",
  sentWith: "sent with the prompt",
  testCase: "test case",
  madeHere: "Made here",
  usedIn: MOMENT_MAP_COPY.usedInSteps,
  /** LC-05: the word before the chips of the steps that take an output in. */
  usedInLabel: "Used in",
  /** LC-03 (README Decision 7): a reader's Inputs, the paste instruction. */
  pasteBefore: "Paste before you send it",
  /** The row's place line: "1.2 · Dataset", or the kind alone for a file or tool that has no number. */
  place: (number: string | null, kind: string) => (number ? `${number} · ${kind}` : kind),
  /** TR-04: the head of a step's inputs row: "2 inputs". */
  inputCount: (n: number) => `${n} ${n === 1 ? "input" : "inputs"}`,
  /** TR-11: on a phone the row shows three inputs, then this. */
  moreInputs: (n: number) => `${n} more ${n === 1 ? "input" : "inputs"}`,
  /** TR-04: where a piece is used, by number alone: "Used in 5 and 7". */
  usedInNumbers: (numbers: readonly string[]) => `Used in ${stepsWords(numbers).replace(/^Steps? /, "")}`,
  /** TR-04: said where an input points at a version of a piece that changed later. */
  laterVersion: (number: string) => `A later version is ${number}`,
  branch: "Branch",
  /** TR-04: what stands after the name of an input that has no number: "test/fixtures/v1 repo". */
  unnumbered: (kind: string) => kind.toLowerCase(),
  /** LP-03: the session a piece came from, after its name ("feat/wire-commands S4") and in its row ("Branch · Session 4"). */
  sessionMark: (n: number) => `S${n}`,
  session: (n: number) => `Session ${n}`,
} as const;

/** One piece a step takes in or makes: a tab on its tile and a row in its window. */
export interface EdgeRow {
  key: string;
  /** The node: a step's id, or a file's or tool's. */
  id: string;
  name: string;
  /** "1.2 · Dataset" under the name. */
  place: string;
  /** TR-04: the number of the piece it is ("2.1"), or of the step whose result it is ("2"); null for one with no number. Never a new one. */
  number: string | null;
  /** Its kind in a word: "Code", "Prompt", "Tool". */
  kind: string;
  /** TR-04: the piece changed after the version this step used: the newest version there is. */
  later?: LaterVersion;
  /** AG-01: the earlier version of an agent this step used: "v1", or "v1, not kept". */
  version?: string;
  /** LP-03: the session it came from: on every input of a step that brings sessions together, and on a session's branch wherever it is taken in. */
  session?: number;
  /** The step it came from, as the tab says it when it is pointed at ("Step 3"); null for a file or a tool. */
  note: string | null;
  /** Its place in the order the build first takes things in: the colour, as the Map's for one build. */
  order: number;
  /** The step a click selects. */
  open: string;
  /** Taken in as a tile sent with the prompt (a test case of a check), rather than passed from an earlier step. */
  sent: boolean;
  /** What the row says it is when it is sent: "sent with the prompt" or "test case". */
  how?: string;
  /** The use that carries it, so a builder's row can Remove it. Absent for a tile sent with the prompt. */
  use?: Use;
  /** Outputs only: the numbers of the steps that take it in, and their ids. Empty: "Made here". */
  usedIn: string[];
  usedInIds: string[];
}

export interface StepEdges {
  /** The tabs on the top edge, in order. */
  inputs: EdgeRow[];
  /** The bottom edge: what this step made, taken in or not. Only the ones taken in are tabs. */
  outputs: EdgeRow[];
}

export interface EdgeContext {
  steps: readonly Step[];
  names: Readonly<Record<string, string>>;
  /** TR-04: what each step made, by step id (`groupOutputs`): the pieces an input may point at, each with its number. */
  outputs?: Readonly<Record<string, readonly GroupOutput[]>>;
  /** LP-03: the build's sessions, so an input can say which one it came from. Absent: none is said. */
  groups?: readonly SessionGroup[];
}

const pieces = new WeakMap<object, Map<string, { piece: GroupOutput; stepId: string }>>();

/** TR-04: a made piece by its id, with the step that made it. */
export function pieceOf(ctx: Pick<EdgeContext, "outputs">, id: string): { piece: GroupOutput; stepId: string } | null {
  if (!ctx.outputs) return null;
  let known = pieces.get(ctx.outputs);
  if (!known) {
    known = new Map(Object.entries(ctx.outputs).flatMap(([stepId, list]) => list.map((piece) => [piece.id, { piece, stepId }] as const)));
    pieces.set(ctx.outputs, known);
  }
  return known.get(id) ?? null;
}

/** "Code" of "Code · TypeScript · 84 lines"; a piece that says no kind is a file. */
export const kindOfPiece = (piece: GroupOutput): string => piece.eyebrow?.split(" · ")[0] || KIND_NAME.file;

/** LC-03 (R3, Decision 2): a step's own output, named by its step: "Step 2 · Homepage copy". A file it makes is named by its file. */
/* LC-04 (Decision 4): an untitled prompt's result is named by its first words in quotes, `Step 2 · "Build the router…"`. */
export const outputNameOf = (step: Pick<Step, "kind" | "number" | "title" | "defaultTitle" | "text"> & Partial<Pick<Step, "summary" | "trigger">>): string => untitledName(step);

export const everyStep = (steps: readonly Step[]): Step[] => steps.flatMap((one) => [one, ...one.children]);

/** The tiles sent with a step, nested to any depth. RT-08: a subagent worked inside it, so it is no input. */
const sentOf = (step: Step): Step[] => (step.sentWith ?? []).flatMap((tile) => (tile.subagent ? [] : [tile, ...sentOf(tile)]));

/**
 * Where one use stands as a tab: the name of what it takes and the step that made it. A file attached to the step is drawn in
 * the prompt's own strip of files and pictures, so it gets no tab and is no row (WD-04 Part 0).
 */
export function tabOfUse(use: Use, user: Step, ctx: EdgeContext): { name: string; maker: Step | null } | null {
  if (use.kind === "file" && (user.attachments ?? []).some((attachment) => attachment.id === use.node_id)) return null;
  const maker = everyStep(ctx.steps).find((one) => one.id === use.node_id) ?? null;
  const name = use.kind === "output" ? (maker ? outputNameOf(maker) : null) : (pieceOf(ctx, use.node_id)?.piece.name ?? ctx.names[use.node_id] ?? null);
  return name ? { name, maker } : null;
}

/** LP-03: where a row's `open` goes: the step or piece, or the session whose branch it is. */
export const edgeTarget = (open: string, groups: EdgeContext["groups"]): RefTarget => ({ kind: groups?.some((group) => groupKey(group) === open) ? "session" : "node", id: open });

/** LP-03: the session each input of a step came from, by the input's id: the session of the step that made it, or whose branch it is. */
export function inputSessionsOf(step: Step, ctx: EdgeContext): Map<string, SessionGroup> {
  const out = new Map<string, SessionGroup>();
  const groups = ctx.groups ?? [];
  if (groups.length === 0) return out;
  for (const use of step.uses) {
    const tab = tabOfUse(use, step, ctx);
    if (!tab) continue;
    const maker = tab.maker?.id ?? pieceOf(ctx, use.node_id)?.stepId;
    const top = maker ? ctx.steps.find((one) => one.id === maker || everyStep(one.children).some((child) => child.id === maker)) : undefined;
    const from = use.kind === "branch" ? groups.find((group) => !group.implicit && groupKey(group) === use.node_id) : top ? groupOfStep(groups, top) : undefined;
    if (from) out.set(use.node_id, from);
  }
  return out;
}

/**
 * LP-03: a join, worked out and never stored: the sessions of a step's inputs when they come from more than one, else nothing. The step's
 * own session counts only through its branch: a step that takes another session's file and carries on from its own work joins nothing.
 */
export function joinedSessionsOf(step: Step, ctx: EdgeContext): Map<string, SessionGroup> {
  const from = inputSessionsOf(step, ctx);
  const own = groupOfStep(ctx.groups ?? [], step);
  const counted = new Set([...from].filter(([id, group]) => group !== own || step.uses.some((use) => use.kind === "branch" && use.node_id === id)).map(([, group]) => group));
  return counted.size > 1 ? from : new Map();
}

const orders = new WeakMap<readonly Step[], Map<string, number>>();

/** Each thing taken in, by its place in the order the build first takes it in: its colour. */
export function takenOrderOf(ctx: EdgeContext): Map<string, number> {
  const known = orders.get(ctx.steps);
  if (known) return known;
  const order = new Map<string, number>();
  // WD-14 (Decision 18): the versions of one file share a colour, so they read as one file across steps.
  const same = sameFileOf(ctx.steps);
  const places = new Map<string, number>();
  const take = (id: string) => {
    if (order.has(id)) return;
    const root = same(id);
    if (!places.has(root)) places.set(root, places.size);
    order.set(id, places.get(root) as number);
  };
  for (const one of everyStep(ctx.steps)) {
    for (const use of one.uses) if (tabOfUse(use, one, ctx)) take(use.node_id);
    for (const tile of sentOf(one)) take(tile.id);
  }
  orders.set(ctx.steps, order);
  return order;
}

/** "Steps 4–6 and 9" where the numbers are whole; a nested step's number ("3.1") as it is. */
export const stepsWords = (numbers: readonly string[]): string =>
  numbers.every((n) => /^\d+$/.test(n)) ? stepsNote(numbers.map(Number)) : `Step${numbers.length > 1 ? "s" : ""} ${numbers.join(", ")}`;

/** A file a step makes, named in its window. */
export interface MadeFile {
  id: string;
  name: string;
}

/**
 * The one reader of a step's ins and outs. Inputs: what it uses (an earlier step's output, a file, a tool), a file attached to
 * it, and each tile sent with it. Outputs: its own result when a later step takes it in, and each file it makes.
 */
export function stepEdgesOf(step: Step, ctx: EdgeContext, made: readonly MadeFile[] = []): StepEdges {
  const order = takenOrderOf(ctx);
  const all = everyStep(ctx.steps);
  const inputs: EdgeRow[] = [];
  const joined = joinedSessionsOf(step, ctx);
  const from = step.uses.some((use) => use.kind === "branch") ? inputSessionsOf(step, ctx) : joined;
  for (const use of step.uses) {
    const tab = tabOfUse(use, step, ctx);
    if (!tab) continue;
    // TR-04: what an input points at is found by its id, so its number is the piece's own wherever the piece now stands.
    const piece = pieceOf(ctx, use.node_id)?.piece ?? null;
    const number = piece?.number ?? tab.maker?.number ?? null;
    const kind = piece ? kindOfPiece(piece) : tab.maker ? kindNameOf(tab.maker) : use.kind === "tool" ? KIND_NAME.tool : use.kind === "branch" ? EDGES_COPY.branch : KIND_NAME.file;
    const later = piece?.later ?? tab.maker?.codeView?.later;
    const session = (joined.get(use.node_id) ?? (use.kind === "branch" ? from.get(use.node_id) : undefined))?.number;
    inputs.push({
      key: `u-${use.node_id}`,
      id: use.node_id,
      name: tab.name,
      place: [EDGES_COPY.place(number, kind), session === undefined ? null : EDGES_COPY.session(session)].filter(Boolean).join(" · "),
      number,
      kind,
      ...(later ? { later } : null),
      ...(session === undefined ? null : { session }),
      note: tab.maker && use.kind === "output" ? stepLabel(tab.maker.number) : null,
      order: order.get(use.node_id) ?? 0,
      open: use.node_id,
      sent: false,
      use,
      ...(step.usedVersions?.[use.node_id] ? { version: step.usedVersions[use.node_id] } : null),
      usedIn: [],
      usedInIds: [],
    });
  }
  // WD-13 (Decision 19): code in a manual step was written by hand there; it is the step's Code section, not something sent in.
  for (const tile of step.kind === "manual" ? [] : sentOf(step)) {
    if (inputs.some((row) => row.id === tile.id)) continue;
    inputs.push({ key: `u-${tile.id}`, id: tile.id, name: stepTitle(tile), place: EDGES_COPY.place(tile.number, KIND_NAME[tile.kind]), number: tile.number, kind: KIND_NAME[tile.kind], note: stepLabel(tile.number), order: order.get(tile.id) ?? 0, open: tile.id, sent: true, how: step.kind === "check" ? EDGES_COPY.testCase : EDGES_COPY.sentWith, usedIn: [], usedInIds: [] });
  }

  const outputs: EdgeRow[] = [];
  const offered: (Pick<EdgeRow, "id" | "name" | "number" | "kind"> & { maker: boolean })[] = [
    { id: step.id, name: outputNameOf(step), number: step.number, kind: kindNameOf(step), maker: true },
    ...made.map((file) => {
      const piece = pieceOf(ctx, file.id)?.piece ?? null;
      return { id: file.id, name: file.name, number: piece?.number ?? null, kind: piece ? kindOfPiece(piece) : KIND_NAME.file, maker: false };
    }),
  ];
  for (const piece of offered) {
    const users = new Map<string, string>();
    for (const user of all) {
      if (user.id === step.id) continue;
      for (const use of user.uses) {
        if (use.node_id !== piece.id || !tabOfUse(use, user, ctx)) continue;
        if (![...users.values()].includes(user.number)) users.set(user.id, user.number);
      }
    }
    // A step's own result is an output only once something takes it in; a file it makes always is.
    if (piece.maker && users.size === 0) continue;
    outputs.push({
      key: `m-${piece.id}`,
      id: piece.id,
      name: piece.name,
      place: EDGES_COPY.place(piece.number, piece.kind),
      number: piece.number,
      kind: piece.kind,
      note: null,
      order: order.get(piece.id) ?? 0,
      open: [...users.keys()][0] ?? step.id,
      sent: false,
      usedIn: [...users.values()],
      usedInIds: [...users.keys()],
    });
  }
  return { inputs, outputs };
}

/** TR-04: the numbers of the steps that take a piece in, by its id. Empty when none does. */
export function usersOf(ctx: EdgeContext, id: string): string[] {
  return [...new Set(everyStep(ctx.steps).filter((user) => user.id !== id && user.uses.some((use) => use.node_id === id && tabOfUse(use, user, ctx))).map((user) => user.number))];
}

/** LC-03: where an output of this step is used, for the step that makes it: its colour's place and the steps that take it in. Null when nothing takes it in (no colour, no line). */
export function outputUseOf(step: Step, ctx: EdgeContext, made: readonly MadeFile[], id: string): { order: number; usedIn: string[]; line: string; short: string; name: string } | null {
  const row = stepEdgesOf(step, ctx, made).outputs.find((one) => one.id === id);
  if (!row || row.usedIn.length === 0) return null;
  return { order: row.order, usedIn: row.usedIn, line: EDGES_COPY.usedIn(stepsWords(row.usedIn)), short: EDGES_COPY.usedInNumbers(row.usedIn), name: row.name };
}

/** LC-03: every output a later step takes in, by the name a prompt may mention (a file's name), with its colour's place. Only files are matched in prose. */
export function mentionableOutputs(ctx: EdgeContext, made: Readonly<Record<string, readonly MadeFile[]>>): { id: string; name: string; order: number }[] {
  const order = takenOrderOf(ctx);
  const out: { id: string; name: string; order: number }[] = [];
  for (const files of Object.values(made)) for (const file of files) if (order.has(file.id)) out.push({ id: file.id, name: file.name, order: order.get(file.id) as number });
  return out;
}

/** LC-03: a prompt's text cut into plain runs and whole-file-name mentions, longest name first, never inside a ``` block or `code`. */
export type ProseRun = { text: string; output?: { id: string; name: string; order: number } };
export function proseRuns(text: string, outputs: readonly { id: string; name: string; order: number }[]): ProseRun[] {
  if (outputs.length === 0 || !text) return [{ text }];
  const names = [...outputs].sort((a, b) => b.name.length - a.name.length);
  const escaped = names.map((one) => one.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const match = new RegExp(`(?<![\\w.-])(?:${escaped.join("|")})(?![\\w-]|\\.\\w)`, "g");
  const runs: ProseRun[] = [];
  // Code is left alone: split on fenced blocks and inline code first.
  for (const part of text.split(/(```[\s\S]*?```|`[^`\n]*`)/g)) {
    if (!part) continue;
    if (part.startsWith("`")) { runs.push({ text: part }); continue; }
    let at = 0;
    for (const m of part.matchAll(match)) {
      const found = names.find((one) => one.name === m[0]);
      if (!found || m.index === undefined) continue;
      if (m.index > at) runs.push({ text: part.slice(at, m.index) });
      runs.push({ text: m[0], output: found });
      at = m.index + m[0].length;
    }
    if (at < part.length) runs.push({ text: part.slice(at) });
  }
  return runs;
}

/**
 * An output row's line: its place, then where it is used. LC-08 (R1): the step's own result sits in that step's own window, whose
 * header already says "Step 1 · Prompt" and whose row is named "Step 1 · Homepage copy", so its line is only where it is used.
 */
export function outputLine(stepId: string, row: EdgeRow): string {
  const use = row.usedIn.length > 0 ? EDGES_COPY.usedIn(stepsWords(row.usedIn)) : EDGES_COPY.madeHere;
  return row.id === stepId ? use : `${row.place} · ${use}`;
}
