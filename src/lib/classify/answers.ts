/* CL-07: one reading of any answer in a classification: what it says and where it came from. The window, the card lines and
   the reader's window all read this, so they cannot disagree. PURE.

   The order: a correction, then what the builder said, then a state in place of an answer, then what the steps say. */

import { STATES_COPY, type AnswerState } from "./states";
import { ACTION_COPY, CONSEQUENTIAL, withoutApprovalLines, type ActionGroup } from "./actionFacts";
import { labelFor, labelsOnce } from "./lines";
import { isLegacy, successorsOf } from "./oldIds";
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

/** One value a reader sees, and the Builds filter for it; null for the builder's own words and for what no filter asks. */
export interface ShownValue {
  label: string;
  key: string | null;
}

const listValues = (list: List, answer: Answer): ShownValue[] => answer.ids.map((id, at) => ({ label: answer.labels[at], key: id.startsWith("custom:") ? null : `${list}:${id}` }));

/** The builder's corrected answer, or what the result can do with no approval. */
export function approvalValues(c: Classification): ShownValue[] {
  const derived = c.derived.autonomy;
  const said = () => listValues("autonomy", answerOf(c, "autonomy"));
  if (c.disputes.autonomy?.values.length) return said();
  if (!derived || derived.state) return [];
  const without = (derived.actions ?? []).flatMap((fact) => (CONSEQUENTIAL.includes(fact.group) ? withoutApprovalLines([fact]).map((label) => ({ label, key: `action:${fact.group}` })) : []));
  if (without.length > 0) return without;
  const reads = derived.actions?.some((fact) => fact.group === "reads-the-web") ? [{ label: ACTION_COPY.group["reads-the-web"], key: null }] : [];
  if (derived.sends_nothing) return [...reads, { label: ACTION_COPY.sendsNothing, key: "action:sends-nothing" }];
  return said();
}

/** `approvalValues`, in words. */
export const approvalLabels = (c: Classification): string[] => approvalValues(c).map((value) => value.label);

/* ── CL-09: what a reader sees, an old build's answers included ── */

/** The list a new one replaced, where the old answer still answers it (Decision 6). */
const REPLACED: Readonly<Partial<Record<List, Facet>>> = { "use-context": "setting", information: "data", "content-notices": "age", review: "oversight", payment: "cost", output: "modality", "code-changes": "skill" };

export interface ReaderAnswer extends Answer {
  values: ShownValue[];
}

/** The answer an older version of the lists took, or null. */
function replacedAnswer(c: Classification, list: List): ReaderAnswer | null {
  const old = REPLACED[list];
  if (!old) return null;
  const give = (answer: Answer): ReaderAnswer | null => (answer.ids.length > 0 ? { ...answer, values: listValues(old, answer) } : null);
  if (old === "setting" || old === "data" || old === "age") {
    const ids = old === "age" ? (c.declared.age ? [c.declared.age] : []) : c.declared[old].map(idOf);
    return give({ ids, labels: ids.map((id) => labelFor(old, id)), state: null, source: "stated", from: [] });
  }
  const answer = answerOf(c, old);
  if (old !== "cost" && old !== "skill") return give(answer);
  /* No coding, free and a paid plan were guesses until CL-02, so they are read only when the builder said them, a cost in the new list's words. A band came from a stated monthly cost. */
  const said = answer.source === "corrected" || answer.source === "stated";
  if (old === "skill") return said ? give(answer) : null;
  const ids = answer.ids.filter((id) => id.startsWith("extra-usage") || (said && id !== "cost-not-stated"));
  const values = ids.map((id) => {
    const to = successorsOf("cost", id).filter((one) => one.list === "payment");
    return to.length === 1 ? { label: labelFor("payment", to[0].id), key: `payment:${to[0].id}` } : { label: labelFor("cost", id), key: null };
  });
  return ids.length > 0 ? { ...answer, ids, labels: values.map((value) => value.label), values } : null;
}

/** The tools of a build: what the steps show, then what the builder named. One that is only mentioned is never one of them (Decision 15). */
function toolsAnswer(c: Classification): ReaderAnswer {
  const steps = answerOf({ ...c, declared: { ...c.declared, stack: [] } }, "stack");
  const relations = steps.source === "derived" ? (c.derived.stack?.relations ?? {}) : {};
  const named = c.declared.stack.filter((tool) => tool.relation !== "mentioned").map(idOf);
  const shown = steps.ids.filter((id) => relations[id] !== "mentioned" && !c.declared.stack.some((tool) => tool.relation === "mentioned" && idOf(tool) === id));
  const ids = labelsOnce("stack", [...shown, ...named]);
  if (ids.length === 0) return { ...answerOf({ ...c, derived: {}, disputes: {}, declared: { ...c.declared, stack: [] } }, "stack"), values: [] };
  const answer: Answer = { ids, labels: ids.map((id) => labelFor("stack", id)), state: null, source: shown.length > 0 ? steps.source : "stated", from: shown.length > 0 ? steps.from : [] };
  return { ...answer, values: listValues("stack", answer) };
}

/** What a reader sees for a list: today's answer, its state, or the answer an older version of the lists took. */
export function readerAnswer(c: Classification, list: List): ReaderAnswer {
  if (list === "stack") return toolsAnswer(c);
  const answer = answerOf(c, list);
  if (list === "autonomy") {
    const values = approvalValues(c);
    /* The actions themselves have no value of the list behind them, but the steps that show them are known. */
    const read = answer.source === "none" && values.length > 0 ? { source: "derived" as const, from: c.derived.autonomy?.from ?? [] } : null;
    return { ...answer, ...read, labels: values.map((value) => value.label), values };
  }
  if (answer.source === "none") return replacedAnswer(c, list) ?? { ...answer, values: [] };
  return { ...answer, values: listValues(list, answer) };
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
