/**
 * TR-02: a build's steps numbered from flat rows, for what reads a few columns and never the whole build (a feed card, a post, the
 * attach picker). The rows are nested and read by the same functions the build page uses (`numberedSteps`, `stepGroups`), so a piece
 * has one number everywhere. A card once numbered rows by a rule of its own and could count made code as a step.
 *
 * `LIGHT_COLUMNS` is what those functions read of a node: a surface selects it, then passes each row through `lightNode`. PURE.
 */

import { buildStepsBare, numberedSteps, type Step } from "./graph";
import { parentNumberOf, stepGroupsOf } from "./stepGroups";
import type { NodeTree } from "./types";

/** What a flat row carries of its node besides its own id, parent, type, title and position. Every one is optional: an older read has fewer. */
export interface LightFields {
  tested?: unknown;
  setup?: unknown;
  step?: unknown;
  session?: string | null;
  /** SW-03 P1: the step a piece was made by. */
  made_by?: string | null;
  /** TR-02: a piece's place among what its step brought back (`payload.order`; "order" is a word PostgREST keeps for itself). */
  made_order?: unknown;
  /** A subagent is numbered after a step's other tiles, or among what it brought back (`insideOrder`). */
  subagent?: unknown;
  /** SW-05: a repository's usages, so a repository placed as setup is not numbered among the steps. */
  usage?: unknown;
  /** SW-05a: a repository Provided as model context the builder left as its own step. */
  own_step?: unknown;
  /** TR-02: a prompt's inputs, and whether a file came with a message: a file sent with a prompt is not a step. */
  uses?: unknown;
  attached?: unknown;
  /** TR-09: code whose producing step was not recorded is not a step of its own. */
  unplaced?: unknown;
  /** TR-02: what says which prompt wrote an old build's code (`makersOf`): the prompt's words, "What did you ask?", the transcript turn. */
  text?: string | null;
  ask?: string | null;
  source_ref?: unknown;
}

export type LightRow = { id: string; parent_id: string | null; position: number | null; type: string; title?: string | null } & LightFields;

export const LIGHT_COLUMNS =
  "source_ref, tested:payload->tested, setup:payload->setup, step:payload->step, text:payload->>text, session:payload->>session, made_by:payload->>made_by, made_order:payload->order, subagent:payload->subagent, usage:payload->usage, own_step:payload->own_step, uses:payload->uses, attached:payload->attached, unplaced:payload->unplaced, ask:payload->>ask";

/** The same fields from a payload held whole (a draft's copied children). */
export function lightFieldsOf(payload: Record<string, unknown> | null | undefined): LightFields {
  const p = payload ?? {};
  const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
  return { tested: p.tested, setup: p.setup, step: p.step, session: str(p.session), made_by: str(p.made_by), made_order: p.order, subagent: p.subagent, usage: p.usage, own_step: p.own_step, uses: p.uses, attached: p.attached, unplaced: p.unplaced, text: str(p.text), ask: str(p.ask) };
}

/** A flat row as the node the build's readers take, with no children. */
export function lightNode(row: LightRow): NodeTree {
  const { tested, setup, step, session, made_by, made_order, subagent, usage, own_step, uses, attached, unplaced, text, ask } = row;
  return {
    id: row.id,
    parent_id: row.parent_id,
    position: row.position,
    type: row.type,
    title: row.title ?? null,
    source_ref: row.source_ref ?? null,
    payload: { tested, setup, step, session, made_by, order: made_order, subagent, usage, own_step, uses, attached, unplaced, text, ask },
    children: [],
  } as unknown as NodeTree;
}

/** The rows as a tree. A row whose parent was not read is left out: it is not a step of its own. */
export function lightTree(rows: readonly LightRow[]): NodeTree[] {
  const byId = new Map(rows.map((row) => [row.id, lightNode(row)]));
  for (const node of byId.values()) if (node.parent_id) byId.get(node.parent_id)?.children.push(node);
  return [...byId.values()].filter((node) => node.parent_id === null);
}

/** The build's numbered steps among the rows, in order. */
export const lightSteps = (rows: readonly LightRow[]): NodeTree[] => numberedSteps(lightTree(rows));

/** Every numbered row's number: a step's "4" with no parent, a piece's "4.2" with the step it is inside ("4"). */
export function rowNumbersOf(rows: readonly LightRow[]): Map<string, { number: string; parent: string | null }> {
  const tree = lightTree(rows);
  const steps = buildStepsBare(tree);
  const out = new Map<string, { number: string; parent: string | null }>();
  const add = (id: string, number: string) => out.set(id, { number, parent: parentNumberOf(number) });
  const walk = (list: readonly Step[]) =>
    list.forEach((step) => {
      add(step.id, step.number);
      walk(step.children);
      walk(step.sentWith ?? []);
    });
  walk(steps);
  for (const group of stepGroupsOf(steps, tree)) for (const piece of group.pieces) add(piece.id, piece.number);
  return out;
}
