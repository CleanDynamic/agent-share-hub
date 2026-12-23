/* CL-07: one reading of any answer in a classification: what it says and where it came from. The window, the card lines and
   the reader's window all read this, so they cannot disagree. PURE.

   The order: a correction, then what the builder said, then a state in place of an answer, then what the steps say. */

import { STATES_COPY, type AnswerState } from "./states";
import { ACTION_COPY, withoutApprovalLines, type ActionGroup } from "./actionFacts";
import { labelFor } from "./lines";
import { isLegacy } from "./oldIds";
import type { Facet, List } from "./taxonomy";
import { DECLARED_LISTS, isCustomEntry, type AnswerKey, type Classification, type DeclaredListKey, type Entry } from "./types";

const KEY_OF_LIST = new Map<List, DeclaredListKey>((Object.entries(DECLARED_LISTS) as [DeclaredListKey, List][]).map(([key, list]) => [list, key]));

/** Where a list's answer is kept in `declared`, when the builder can say it there. Otherwise it is only worked out or corrected. */
export const declaredKeyOf = (list: List): "field" | "task" | "stack" | DeclaredListKey | null => (list === "field" || list === "task" || list === "stack" ? list : (KEY_OF_LIST.get(list) ?? null));

export type AnswerSource = "corrected" | "stated" | "derived" | "none";

export interface Answer {
  ids: string[];
  labels: string[];
  state: AnswerState | null;
  source: AnswerSource;
  /** The steps a worked-out answer came from. */
  from: string[];
}

const idOf = (entry: Entry): string => (isCustomEntry(entry) ? `custom:${entry.custom}` : entry.id);

export function answerOf(c: Classification, list: List): Answer {
  const said = (ids: string[], source: AnswerSource, from: string[] = []): Answer => ({ ids, labels: ids.map((id) => labelFor(list, id)), state: null, source, from });
  const derived = c.derived[list];
  const dispute = c.disputes[list];
  if (dispute && dispute.values.length > 0) return said(dispute.values, derived && (derived.values.length > 0 || derived.state || derived.choose_again) ? "corrected" : "stated", derived?.from);
  const key = declaredKeyOf(list);
  const entries = key ? (c.declared[key] as readonly Entry[]) : [];
  if (entries.length > 0) return said(entries.map(idOf), "stated");
  const state = key ? c.declared.states[key as AnswerKey] : undefined;
  if (state) return { ids: [], labels: [], state, source: "stated", from: [] };
  if (derived?.state) return { ids: [], labels: [], state: derived.state, source: "derived", from: derived.from };
  if (derived && derived.values.length > 0) return said(derived.values, "derived", derived.from);
  return said([], "none");
}

/** What an answer reads: its labels, its state, or "Not recorded". Missing is never no (Decision 5). */
export const answerWords = (answer: Answer): string => (answer.labels.length > 0 ? answer.labels.join(", ") : STATES_COPY[answer.state ?? "not_recorded"]);

/** The builder's corrected answer, or what the result can do with no approval, in words. */
export function approvalLabels(c: Classification): string[] {
  const derived = c.derived.autonomy;
  if (c.disputes.autonomy?.values.length) return answerOf(c, "autonomy").labels;
  if (!derived || derived.state) return [];
  const without = withoutApprovalLines(derived.actions);
  if (without.length > 0) return without;
  const reads = derived.actions?.some((fact) => fact.group === "reads-the-web") ? [ACTION_COPY.group["reads-the-web"]] : [];
  if (derived.sends_nothing) return [...reads, ACTION_COPY.sendsNothing];
  return answerOf(c, "autonomy").labels;
}

/** The answers that say every action is approved first. */
const APPROVES = ["you-do-each-step", "ai-suggests-and-you-approve"];

const SHOWN_WITHOUT: Partial<Record<ActionGroup, string>> = {
  "sends-messages": "The steps show a send without approval.",
  "changes-files-or-records": "The steps show a change to files or records without approval.",
  "spends-money": "The steps show a payment without approval.",
  "controls-devices": "The steps show a device controlled without approval.",
};

/**
 * Decision 10: where a correction disagrees with the steps, one line for the BUILDER only. Null when they agree or nothing
 * was worked out. Never drawn for a reader.
 */
export function disagreementOf(c: Classification, list: List): string | null {
  const dispute = c.disputes[list];
  const derived = c.derived[list];
  if (!dispute || !derived || dispute.values.length === 0) return null;
  if (list === "autonomy") {
    const act = derived.actions?.find((fact) => fact.approval === "without" && SHOWN_WITHOUT[fact.group]);
    return act && dispute.values.some((value) => APPROVES.includes(value)) ? (SHOWN_WITHOUT[act.group] as string) : null;
  }
  const missed = derived.values.filter((value) => !dispute.values.includes(value));
  if (missed.length === 0) return null;
  return `The steps show: ${missed.map((id) => labelFor(list, id)).join(", ")}.`;
}

/** The labels of an old answer that has to be chosen again (Decision 7): never a value the builder has since replaced. */
export function oldAnswer(c: Classification, list: List): string[] {
  const old = (facet: "setting" | "data") => c.declared[facet].filter((entry) => isCustomEntry(entry) || isLegacy(facet as Facet, entry.id)).map((entry) => labelFor(facet, idOf(entry)));
  if (list === "use-context") return old("setting");
  if (list === "information") return old("data");
  if (list === "content-notices") return c.declared.age ? [labelFor("age", c.declared.age)] : [];
  return [];
}

/** An old monthly band with no dated estimate in its place. */
const oldCost = (c: Classification): boolean => c.declared.cost_estimates.length === 0 && [...(c.disputes.cost?.values ?? c.derived.cost?.values ?? [])].some((id) => id.startsWith("extra-usage"));

/** Whether the builder's window asks for an answer again in place of showing one. */
export function mustChooseAgain(c: Classification, list: List): boolean {
  if (list === "cost") return oldCost(c);
  if (list === "autonomy") return Boolean(c.derived.autonomy?.choose_again) && !c.disputes.autonomy;
  return oldAnswer(c, list).length > 0 && answerOf(c, list).source === "none";
}
