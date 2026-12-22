/* RT-06 Part 3: a session that changed its model part way.

   `making.sessions_meta[key].model_changes: [{ from_node_id, model }]`: from that step onwards the session ran on `model`. A step
   that names its own model keeps it. A change whose step has gone is not applied. Pure: no I/O. */

import { modelLabel } from "@/lib/models/registry";

export interface ModelChange {
  from_node_id: string;
  model: string;
}

export const MODEL_CHANGES_MAX = 50;
const MODEL_MAX = 80;
const ID_MAX = 120;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Stored changes, read defensively: one per step, the last one said. */
export function modelChangesOf(raw: unknown): ModelChange[] {
  if (!Array.isArray(raw)) return [];
  const byStep = new Map<string, ModelChange>();
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const from = said(entry.from_node_id, ID_MAX);
    const model = said(entry.model, MODEL_MAX);
    if (from && model) byStep.set(from, { from_node_id: from, model });
  }
  return [...byStep.values()].slice(0, MODEL_CHANGES_MAX);
}

interface Holder {
  id: string;
  children: readonly Holder[];
  sentWith?: readonly Holder[];
  made?: readonly Holder[];
}
const holds = (step: Holder, id: string): boolean => step.id === id || [...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])].some((inner) => holds(inner, id));

/** The model a session changed to at this top-level step (or at a piece inside it), as a label; null when it did not change there. */
export function changedAt(step: Holder, changes: readonly ModelChange[] | undefined): string | null {
  const found = changes?.filter((change) => holds(step, change.from_node_id)) ?? [];
  return found.length > 0 ? modelLabel(found[found.length - 1].model) || found[found.length - 1].model : null;
}

/** RT-08: each change of model, as a label, with the number of the step it began at; a change to the model already in use is none. */
export function switchesOf(first: string | null, steps: readonly (Holder & { number: string })[], changes: readonly ModelChange[] | undefined): { model: string; from: string }[] {
  let now = first;
  return steps.flatMap((step) => {
    const model = changedAt(step, changes);
    if (!model || model === now) return [];
    now = model;
    return [{ model, from: step.number }];
  });
}

/** Every model a session ran on, once each, in the order it ran on them; empty when it never changed. */
export function modelsAcross(first: string | null, steps: readonly Holder[], changes: readonly ModelChange[] | undefined): string[] {
  const out = first ? [first] : [];
  for (const step of steps) {
    const model = changedAt(step, changes);
    if (model && !out.includes(model)) out.push(model);
  }
  return out.length > 1 || (out.length === 1 && !first) ? out : [];
}
