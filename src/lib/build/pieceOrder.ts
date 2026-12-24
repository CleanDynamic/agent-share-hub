/**
 * TR-10 Part 2b: moving a piece inside its step. A step's pieces are what was sent with it, then what it brought back (`stepGroups.ts`),
 * and the first are stored in two ways: tiles nested in the step, and the files attached to a prompt. A piece moves among its own kind
 * of place only: nothing it brought back can stand before what was sent. Subagents numbered among the outputs move among them. Moving one to another step is Send with Step n. PURE.
 */

import { attachmentNumberOf, cameBackOf, type GroupOutput } from "./stepGroups";
import type { Step } from "./graph";

/** How the pieces around one are stored: nested in the step (its subagents apart), attached to its message, or brought back by it. */
export type PieceHome = "nested" | "attached" | "made";

export interface PieceRow {
  home: PieceHome;
  /** The step they are inside. */
  stepId: string;
  /** The pieces it can move among, itself with them, in the order they are drawn. */
  ids: string[];
  at: number;
  /** How many tiles of the step stand before the first of `ids`, for a nested tile's place. */
  before: number;
}

const find = (list: readonly string[], id: string) => list.indexOf(id);

function rowIn(step: Step, id: string, made: readonly GroupOutput[]): PieceRow | null {
  const nested = step.sentWith ?? [];
  const tile = nested.find((one) => one.id === id);
  if (tile && !(step.backTogether && tile.subagent)) {
    const like = nested.filter((one) => Boolean(one.subagent) === Boolean(tile.subagent));
    const ids = like.map((one) => one.id);
    return { home: "nested", stepId: step.id, ids, at: find(ids, id), before: nested.indexOf(like[0]) };
  }
  const attached = (step.attachments ?? []).map((one) => one.id);
  if (attached.includes(id)) return { home: "attached", stepId: step.id, ids: attached, at: find(attached, id), before: 0 };
  const back = cameBackOf(step, made).map((one) => one.id);
  return back.includes(id) ? { home: "made", stepId: step.id, ids: back, at: find(back, id), before: 0 } : null;
}

/** The pieces a piece can move among; null for a step, and for anything not inside one. */
export function pieceRowOf(steps: readonly Step[], outputs: Readonly<Record<string, readonly GroupOutput[]>> | undefined, id: string): PieceRow | null {
  for (const step of steps) {
    const inside = [...step.children, ...(step.sentWith ?? [])];
    const row = rowIn(step, id, outputs?.[step.id] ?? []) ?? pieceRowOf(inside, outputs, id);
    if (row) return row;
  }
  return null;
}

/** Whether it can go one place up or down among them. */
export const canMovePiece = (row: PieceRow, by: -1 | 1): boolean => row.at + by >= 0 && row.at + by < row.ids.length;

/** The same pieces with one taken out and put back at `to`. */
export function movedTo(ids: readonly string[], id: string, to: number): string[] {
  const rest = ids.filter((one) => one !== id);
  rest.splice(Math.max(0, Math.min(to, rest.length)), 0, id);
  return rest;
}

type Outputs = Readonly<Record<string, readonly GroupOutput[]>>;

/** TR-10 Parts 3 and 4: every step's and piece's number, by its id. A number is worked out, so this is only ever compared with, never stored. */
export function numbersById(steps: readonly Step[], outputs: Outputs): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (step: Step) => {
    if (step.number) out.set(step.id, step.number);
    for (const inner of [...step.children, ...(step.sentWith ?? [])]) walk(inner);
    if (step.number) (step.attachments ?? []).forEach((one, at) => out.set(one.id, attachmentNumberOf(step, at)));
    for (const made of outputs[step.id] ?? []) if (made.number) out.set(made.id, made.number);
  };
  steps.forEach(walk);
  return out;
}

export const PIECE_ORDER_COPY = {
  /** The mark on a step added since the page was opened. */
  added: "Added",
  /** In Details, when a piece has another number than when the page was opened: "Command 6.4 · was 5.4". */
  was: (number: string) => `was ${number}`,
  up: "Move up",
  down: "Move down",
  first: "It is the first of these",
  last: "It is the last of these",
  /** Announced: "5.4 moved. It is now 5.3." */
  said: (was: string, now: string) => `${was} moved. It is now ${now}.`,
  grip: (name: string) => `Move ${name}`,
} as const;
