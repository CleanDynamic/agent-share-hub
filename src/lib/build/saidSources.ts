// LC-00: the facts each container draws, worked out from the data the container already holds. PURE.
//
// A fact is provided only where it is visibly drawn (R2): a session head draws its harness, its model and date (`detail`) and its
// title, so the tiles under it may leave those out. A caller whose head is folded or not drawn passes nothing.

import { modelLabel } from "@/lib/models/registry";
import { toolName } from "@/lib/tools/registry";
import type { SaidAbove } from "./saidAbove";

interface SessionLike {
  tool: string;
  /** "{model} · {d MMM}". */
  detail: string;
  title?: string;
  date?: string;
}

/** What a session's head says: its harness, its model, its date and its title. LC-04: `steps`, how many steps it holds (Decision 5). */
export function saidBySession(head: SessionLike, steps?: number): SaidAbove {
  const harness = head.tool ? (toolName(head.tool) ?? head.tool) : undefined;
  const date = head.date?.trim() || undefined;
  const model = date && head.detail.endsWith(date) ? head.detail.slice(0, -date.length).replace(/ · $/, "") : head.detail;
  return {
    ...(harness ? { harness } : null),
    ...(model.trim() ? { model: model.trim() } : null),
    ...(date ? { date } : null),
    ...(head.title?.trim() ? { sessionTitle: head.title.trim() } : null),
    ...(steps !== undefined ? { sessionSteps: steps } : null),
  };
}

/** What a step tile or window says of itself: its number and, when it is drawn, its title. */
export function saidByStep(step: { number: string | number; title?: string | null }, options: { titleShown?: boolean } = {}): SaidAbove {
  return {
    stepNumber: String(step.number),
    ...(options.titleShown !== false && step.title?.trim() ? { stepTitle: step.title.trim() } : null),
  };
}

/** What a check tile or window says of its last run: a "since" line is on screen. */
export const SAID_SINCE: SaidAbove = { sinceShown: true };

/** What a window says of its comments: the heading already counts them. */
export const saidComments = (n: number): SaidAbove => ({ commentCountShown: n });

/** A model name as the header draws it, for a caller that holds only the stored id. */
export const saidModel = (id: string): SaidAbove => ({ model: modelLabel(id) });
