/**
 * TR-06: what a stored text says (`payload` of a `text` node: design/reference/tile-rule/README.md, "Stored shapes"), and for a plan its
 * items, the states its source recorded for them and the plan it revises. Its tile, its window and its copies are drawn from this and
 * read nothing else. Everything here is text and is never read as HTML. PURE.
 */

import { completenessOf, withPart, type Completeness, type PastedPart } from "./completeness";
import { shortDay } from "./shortDay";

export interface PlanItem {
  text: string;
  /** The source's own word for where it stood: "completed". Null when none was recorded. */
  state: string | null;
}

export type PlanKind = "proposed_approach" | "task_list";

export interface PlanFacts {
  kind: PlanKind | null;
  items: PlanItem[];
  /** "Claude Code's to-do list"; null when the record does not say. */
  statesFrom: string | null;
  /** "end of Session 3", or "4 Nov" when the source gave a time. */
  statesAt: string | null;
  /** The states were typed by the builder, not read from a source. */
  statesByBuilder: boolean;
  /** The earlier plan it revises. */
  revisionOf: string | null;
}

export interface TextFacts {
  heading: string | null;
  text: string;
  /** Null for text that is not a plan. */
  plan: PlanFacts | null;
  /** It came from a session log or a file, not from the builder's hands. */
  /** Its line in that log, when the record says. */
  logLine: number | null;
  missing: Completeness;
}

export const TEXT_COPY = {
  text: "Text",
  plan: "Plan",
  kinds: { proposed_approach: "Proposed approach", task_list: "Recorded task list" } as Record<PlanKind, string>,
  items: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "item" : "items"}`,
  revisedIn: (numbers: readonly string[]) => `revised in ${listOf(numbers)}`,
  revisionOf: (number: string) => `Revision of ${number}`,
  itemsChanged: (n: number) => (n === 0 ? "No item changed" : `${n.toLocaleString("en-GB")} ${n === 1 ? "item" : "items"} changed`),
  changes: (at: readonly number[]) => `changes ${itemsAt(at)}`,
  adds: (at: readonly number[]) => `adds ${itemsAt(at)}`,
  leavesOut: (n: number) => `leaves out ${TEXT_COPY.items(n)}`,
  sameItems: "changes no item",
  /** In a revision's window, the row of the plan it revises: "the earlier plan; this one changes item 2". */
  earlierPlan: (words: string) => `the earlier plan; this one ${words}`,
  noItems: "It lists no items.",
  noText: "It holds no text.",
  states: "Recorded item states",
  item: (n: number) => `Item ${n}`,
  /** States the builder typed: theirs to read as "You said", a reader's as the builder's. */
  statesSaid: (maker: boolean) => `${maker ? "You said" : "The builder said"}. ${TEXT_COPY.notChecked}`,
  /** "Claude Code's to-do list at the end of Session 3. Not checked by OpenBuilds." */
  statesSource: (from: string | null, at: string | null) => `${from ? `${from}${at ? ` ${at}` : ""}.` : "Where these were recorded is not known."} ${TEXT_COPY.notChecked}`,
  at: (when: string, day: boolean) => (day ? `on ${when}` : `at ${/^(end|start)\b/i.test(when) ? "the " : ""}${when}`),
  notChecked: "Not checked by OpenBuilds.",
  revisions: "Revisions",
  inputs: "Inputs",
  facts: "Facts",
  kind: "Kind",
  cameBackFrom: "Came back from",
  copyRecorded: "Copy as recorded",
  copyFresh: "Copy as a fresh checklist",
  copyText: "Copy text",
  copiedRecorded: "Copied as recorded",
  copiedFresh: "Copied as a fresh checklist",
  copiedText: "Text copied",
} as const;

const listOf = (words: readonly string[]): string => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const itemsAt = (at: readonly number[]): string => `${at.length === 1 ? "item" : "items"} ${listOf(at.map(String))}`;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** "at the end of Session 3", or "on 4 Nov" where the source gave a time. */
function whenOf(value: unknown): string | null {
  const when = said(value);
  if (!when) return null;
  const day = /^\d{4}-\d{2}-\d{2}/.test(when) ? shortDay(when) : "";
  return TEXT_COPY.at(day || when, Boolean(day));
}

/** `source` is the node's `source_ref`: where in a session log or a file it came from. */
export function textFactsOf(payload: unknown, source?: unknown): TextFacts {
  const p = isRecord(payload) ? payload : {};
  const plan = p.variant === "plan" ? (isRecord(p.plan) ? p.plan : {}) : null;
  return {
    heading: said(p.heading),
    text: said(p.text) ?? "",
    plan: plan
      ? {
          kind: plan.kind === "proposed_approach" || plan.kind === "task_list" ? plan.kind : null,
          items: (Array.isArray(plan.items) ? plan.items : []).flatMap((item): PlanItem[] => {
            const text = isRecord(item) ? said(item.text) : null;
            return text ? [{ text, state: said((item as Record<string, unknown>).recorded_state) }] : [];
          }),
          statesFrom: said(plan.states_from),
          statesAt: whenOf(plan.states_at),
          statesByBuilder: plan.states_by === "builder",
          revisionOf: said(plan.revision_of),
        }
      : null,
    logLine: isRecord(source) && typeof source.record_index === "number" ? source.record_index : null,
    missing: completenessOf(p),
  };
}

/* ── the list inside a text ── */

/** A numbered or a bulleted line, with the box a Markdown list may put after its mark. */
const LIST_LINE = /^\s*(?:[-*+•]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*\S)\s*$/;

/**
 * A pasted text as a plan: one item for each numbered or bulleted line, and the words around them. A line that is set in under an item
 * goes on with it. A box that was ticked in the paste says nothing about the item, so its state is left empty.
 */
export function splitPlan(pasted: string): { text: string; items: string[] } {
  const parts = partsOf(pasted);
  return { text: joined(parts.filter((part) => part.item === null)), items: parts.flatMap((part) => (part.item === null ? [] : [part.item])) };
}

/** A pasted text without the list lines that became `items`. A line the builder said is not an item stays in the words. */
export function textWithout(pasted: string, items: readonly string[]): string {
  const left = [...items];
  return joined(
    partsOf(pasted).filter((part) => {
      const at = part.item === null ? -1 : left.indexOf(part.item);
      if (at >= 0) left.splice(at, 1);
      return at < 0;
    }),
  );
}

/** A text as its lines, with each list line, and what is set in under it, as one part. */
function partsOf(pasted: string): { lines: string[]; item: string | null }[] {
  const parts: { lines: string[]; item: string | null }[] = [];
  for (const line of pasted.split(/\r?\n/)) {
    const last = parts[parts.length - 1];
    const item = LIST_LINE.exec(line)?.[1] ?? null;
    if (item === null && last && last.item !== null && /^\s+\S/.test(line)) {
      last.lines.push(line);
      last.item += ` ${line.trim()}`;
    } else parts.push({ lines: [line], item });
  }
  return parts;
}
const joined = (parts: readonly { lines: string[] }[]): string => parts.flatMap((part) => part.lines).join("\n").replace(/\n{3,}/g, "\n\n").trim();

const norm = (value: string): string => value.toLowerCase().replace(/\s+/g, " ").trim();

/** A plan's own words without its list: an imported plan's text can hold both, and the list is drawn once, from its items. */
export function approachOf(facts: Pick<TextFacts, "text" | "plan">): string {
  const items = new Set((facts.plan?.items ?? []).map((item) => norm(item.text)));
  return items.size === 0 ? facts.text : joined(partsOf(facts.text).filter((part) => part.item === null || !items.has(norm(part.item))));
}

/* ── revisions ── */

export interface PlanChange {
  /** The revision's own items that are worded another way, by their place. */
  changed: number[];
  added: number[];
  /** How many of the earlier plan's items it does not have. */
  leftOut: number;
}

/** What a revision does to the items of the plan it revises. A state is not a change of an item. */
export function planChangeOf(earlier: readonly PlanItem[], revision: readonly PlanItem[]): PlanChange {
  const before = new Set(earlier.map((item) => norm(item.text)));
  const after = new Set(revision.map((item) => norm(item.text)));
  const fresh = revision.flatMap((item, at) => (before.has(norm(item.text)) ? [] : [at + 1]));
  const gone = earlier.filter((item) => !after.has(norm(item.text))).length;
  return { changed: fresh.slice(0, gone), added: fresh.slice(gone), leftOut: Math.max(0, gone - fresh.length) };
}

/** "1 item changed": everything the revision does to an item, counted. */
export const changedCount = (change: PlanChange): number => change.changed.length + change.added.length + change.leftOut;

/** "changes item 2", "changes item 2, adds item 5", "leaves out 1 item". */
export function changeWords(change: PlanChange): string {
  const parts = [change.changed.length > 0 ? TEXT_COPY.changes(change.changed) : null, change.added.length > 0 ? TEXT_COPY.adds(change.added) : null, change.leftOut > 0 ? TEXT_COPY.leavesOut(change.leftOut) : null].filter(Boolean);
  return parts.join(", ") || TEXT_COPY.sameItems;
}

/** One plan another is linked to: its number, its name, the step it sits in, and what the later of the two does to the earlier's items. */
export interface PlanLink {
  id: string;
  number: string;
  name: string;
  step: string;
  change: PlanChange;
}

/** A plan's links, both ways: the plan it revises, and each plan that revises it, in the build's order. */
export interface PlanLinks {
  revises?: PlanLink;
  revisedIn: PlanLink[];
}

/** Read from the pieces once they have their numbers. A link to a plan that is not in the build, or to itself, is no link. */
export function planLinksOf(plans: readonly { id: string; number: string; name: string; step: string; plan: PlanFacts }[]): Map<string, PlanLinks> {
  const byId = new Map(plans.map((one) => [one.id, one]));
  const out = new Map<string, PlanLinks>(plans.map((one) => [one.id, { revisedIn: [] }]));
  for (const later of plans) {
    const earlier = later.plan.revisionOf && later.plan.revisionOf !== later.id ? byId.get(later.plan.revisionOf) : undefined;
    if (!earlier) continue;
    const change = planChangeOf(earlier.plan.items, later.plan.items);
    const link = ({ id, number, name, step }: typeof later): PlanLink => ({ id, number, name, step, change });
    (out.get(later.id) as PlanLinks).revises = link(earlier);
    (out.get(earlier.id) as PlanLinks).revisedIn.push(link(later));
  }
  return out;
}

/* ── the tile ── */

/** How many items a plan's tile shows. */
export const PLAN_SAMPLE_ITEMS = 2;

/** The first two items; a revision shows none, because its line and its footer say what it changes. */
export const planSampleOf = (facts: TextFacts, links?: PlanLinks): string[] => (links?.revises ? [] : (facts.plan?.items ?? []).slice(0, PLAN_SAMPLE_ITEMS).map((item) => item.text));

/** "4 items", "revised in 5.1"; a revision: "1 item changed". */
export function textFooterOf(facts: TextFacts, links?: PlanLinks): string[] {
  if (!facts.plan) return [];
  const later = links?.revisedIn.length ? [TEXT_COPY.revisedIn(links.revisedIn.map((link) => link.number))] : [];
  if (links?.revises) return [TEXT_COPY.itemsChanged(changedCount(links.revises.change)), ...later];
  return [...(facts.plan.items.length > 0 ? [TEXT_COPY.items(facts.plan.items.length)] : []), ...later];
}

/* ── copies ── */

/** The plan as it was recorded: its heading, its words, its items in order, and each state in the source's own word. */
export function copyAsRecorded(facts: TextFacts): string {
  const items = facts.plan?.items ?? [];
  const list = items.map((item, at) => `${at + 1}. ${item.text}${item.state ? ` (${item.state})` : ""}`).join("\n");
  return [facts.heading, approachOf(facts), list].filter(Boolean).join("\n\n");
}

/** Every item as an open box and no state: the record itself is unchanged. */
export const copyAsFresh = (facts: TextFacts): string => (facts.plan?.items ?? []).map((item) => `- [ ] ${item.text}`).join("\n");

/* ── what the builder writes ── */

export const PLAN_ITEMS_MAX = 200;
export const PLAN_ITEM_MAX = 2_000;
export const PLAN_STATE_MAX = 60;
export const TEXT_HEADING_MAX = 200;

/** A text or a plan as the builder's screen hands it over. */
export interface TextInput {
  heading: string | null;
  text: string;
  plan: { items: PlanItem[]; revisionOf: string | null } | null;
  /** "I pasted only part of it". */
  part: PastedPart;
  /** TR-09: on an imported text the builder changed: false keeps that it was changed, and not what it said. */
  keepOriginal?: boolean;
}

/** Why it cannot be kept, or null. */
export function textRefusal(input: TextInput, max: number): string | null {
  const items = input.plan?.items ?? [];
  if (!input.text.trim() && items.length === 0) return "A text needs its words.";
  if (input.text.length > max) return `Text: ${max.toLocaleString("en-GB")} characters max`;
  if ((input.heading ?? "").length > TEXT_HEADING_MAX) return `Heading: ${TEXT_HEADING_MAX} characters max`;
  if (items.length > PLAN_ITEMS_MAX) return `A plan holds ${PLAN_ITEMS_MAX} items at most.`;
  if (items.some((item) => !item.text.trim() || item.text.length > PLAN_ITEM_MAX)) return `An item is 1 to ${PLAN_ITEM_MAX.toLocaleString("en-GB")} characters.`;
  return items.some((item) => (item.state ?? "").length > PLAN_STATE_MAX) ? `A state: ${PLAN_STATE_MAX} characters max` : null;
}

/**
 * The payload of a text the builder wrote or changed. What its source recorded stays: a plan's kind, where its states came from and
 * when, and each state beside its item. A state is said to be the builder's only on a plan no source recorded.
 */
export function textPayloadOf(input: TextInput, was: Record<string, unknown> = {}): Record<string, unknown> {
  const { heading: _heading, text: _text, variant: _variant, plan: before, ...rest } = was;
  const kept = isRecord(before) ? before : {};
  const { revision_of: _revision, items: _items, states_by: _by, ...plan } = kept;
  const recorded = typeof kept.states_from === "string";
  const heading = input.heading?.trim();
  return withPart(
    {
      ...rest,
      text: input.text.trim(),
      ...(heading ? { heading } : null),
      ...(input.plan
        ? {
            variant: "plan",
            plan: {
              kind: "proposed_approach",
              ...plan,
              items: input.plan.items.map((item) => ({ text: item.text.trim(), ...(item.state?.trim() ? { recorded_state: item.state.trim() } : null) })),
              ...(!recorded && input.plan.items.some((item) => item.state?.trim()) ? { states_by: "builder" } : null),
              ...(input.plan.revisionOf ? { revision_of: input.plan.revisionOf } : null),
            },
          }
        : null),
    },
    input.part,
  );
}
