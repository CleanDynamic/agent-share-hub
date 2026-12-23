/* CL-07, CL-09: a reader's sections of the classification: what each is called, its rows, and what each row says. PURE, and
   light: the reader's window and the build page both draw it, and the page carries no window recipes at rest.

   Nothing here says that a correction disagrees with the steps (Decision 10). A row with no answer says "Not recorded". */

import { sizeLine } from "@/lib/models/facts";

import { answerOf, answerWords, approvalLabels, readerAnswer, type Answer, type ShownValue } from "./answers";
import { labelFor } from "./lines";
import { LIST_LABEL, type List } from "./taxonomy";
import { isCustomEntry, type Classification, type CostEstimate } from "./types";

export const CLASSIFICATION_COPY = {
  eyebrow: (posted: boolean) => `Classification · ${posted ? "Build" : "Draft"}`,
  about: "About it",
  madeWith: "Made with",
  using: "Using it",
  rebuild: "To rebuild",
  notices: "Notices",
  results: "Results",
  approval: "Without approval",
  cost: "Cost",
  information: "Information",
  content: "Content",
  tools: "Tools",
  notAssessed: "OpenBuilds has not assessed it.",
  techniques: "How it was made, not what the result does.",
  corrected: "Corrected",
  suggested: "Suggested",
  from: (n: number) => `From ${n} ${n === 1 ? "step" : "steps"}`,
} as const;

/** What a list is called in the window, where its section already says part of it. */
const ROW_LABEL: Partial<Record<List, string>> = { autonomy: CLASSIFICATION_COPY.approval, stack: CLASSIFICATION_COPY.tools, "content-notices": CLASSIFICATION_COPY.content, built: "Result", field: "Subject", cost: CLASSIFICATION_COPY.cost };
export const rowLabel = (list: List): string => ROW_LABEL[list] ?? LIST_LABEL[list];

/** The rows of each section that is always there, in the window's order. */
export const USING_ROWS: readonly List[] = ["ai-making", "ai-when-used", "autonomy", "review"];
export const REBUILD_ROWS: readonly List[] = ["code-changes", "setup", "payment", "cost"];
export const NOTICE_ROWS: readonly List[] = ["sensitive-use", "information", "content-notices"];

/** The words of a row: its answer, or its state, or "Not recorded". */
export function rowWords(c: Classification, list: List): { words: string; quiet: boolean; answer: Answer } {
  const answer = answerOf(c, list);
  const labels = list === "autonomy" ? approvalLabels(c) : answer.labels;
  return labels.length > 0 ? { words: list === "autonomy" ? labels.join(" · ") : labels.join(", "), quiet: false, answer } : { words: answerWords({ ...answer, labels: [] }), quiet: true, answer };
}

/* ── cost ── */

const STAGE_WORDS = { rebuild: "to rebuild", run: "to run", use: "to use" } as const;
const UNIT_WORDS = { per_month: "a month", per_run: "each run", per_1m_tokens: "for 1M tokens", one_off: "" } as const;

const money = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

/** "About £18.40 to rebuild", "About £10 to £50 a month to run". */
export function costWords(cost: CostEstimate): string {
  const amount = typeof cost.amount === "number" ? money(cost.amount, cost.currency) : `${money(cost.amount.min, cost.currency)} to ${money(cost.amount.max, cost.currency)}`;
  return ["About", amount, UNIT_WORDS[cost.unit], STAGE_WORDS[cost.stage]].filter(Boolean).join(" ");
}

/** "16 Dec 2026", in UTC; empty for a date that is missing or unreadable. */
export function costDate(cost: CostEstimate): string {
  const at = new Date(cost.checked);
  return cost.checked && !Number.isNaN(at.getTime()) ? at.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
}

/* ── the sections ── */

export interface ReaderRow {
  list: List;
  label: string;
  /** Its values joined, its state, or "Not recorded". */
  words: string;
  values: ShownValue[];
  /** A state, or no answer: drawn quiet. */
  quiet: boolean;
  /** No answer at all, not even a state. */
  missing: boolean;
  /** "Corrected" or "From 3 steps"; null when the builder said it. */
  mark: string | null;
  lines: string[];
  /** The steps it came from. */
  from: string[];
}

export interface ReaderSection {
  id: "about" | "made-with" | "using" | "rebuild" | "notices";
  title: string;
  rows: ReaderRow[];
}

/** The optional lists a reader sees when they are answered, each under the section it says more about. */
const MADE_WITH: readonly List[] = ["technique", "stack", "method", "where-it-ran", "lifecycle", "compute"];
const REBUILD_MORE: readonly List[] = ["deployment", "reuse-terms"];
const ABOUT_MORE: readonly List[] = ["use-context", "app-pattern", "stage", "input", "output"];

/** CL-10: what the build is based on, by its name or link, and what the builder changed. Never whether it matched. */
function basedOnRow(c: Classification): ReaderRow {
  const entries = c.declared.based_on.map((entry) => ({ entry, label: isCustomEntry(entry) ? entry.custom : labelFor("based-on", entry.id) }));
  const values = entries.map(({ entry, label }): ShownValue => ({ label: entry.target ?? label, key: isCustomEntry(entry) ? null : `based-on:${entry.id}` }));
  const lines = entries.flatMap(({ entry, label }) => [entry.target ? label : null, entry.changed ?? null].filter((line): line is string => line !== null));
  const quiet = values.length === 0;
  return { list: "based-on", label: rowLabel("based-on"), words: quiet ? answerWords({ ...answerOf(c, "based-on"), labels: [] }) : values.map((value) => value.label).join(", "), values, quiet, missing: quiet, mark: null, lines: [...new Set(lines)], from: [] };
}

function costRow(c: Classification): ReaderRow {
  const cost = c.declared.cost_estimates[0] ?? null;
  const old = (c.disputes.cost?.values ?? c.derived.cost?.values ?? []).filter((id) => id !== "cost-not-stated").map((id) => labelFor("cost", id));
  const answer = answerOf(c, "cost");
  const words = cost ? costWords(cost) : old.length > 0 ? old.join(", ") : answerWords({ ...answer, labels: [] });
  const quiet = !cost && old.length === 0;
  return { list: "cost", label: CLASSIFICATION_COPY.cost, words, values: quiet ? [] : [{ label: words, key: null }], quiet, missing: quiet && answer.state === null, mark: null, lines: cost ? [costDate(cost)].filter(Boolean) : [], from: [] };
}

function rowOf(c: Classification, list: List): ReaderRow {
  if (list === "cost") return costRow(c);
  if (list === "based-on") return basedOnRow(c);
  const answer = readerAnswer(c, list);
  const quiet = answer.values.length === 0;
  const mark = answer.source === "corrected" ? CLASSIFICATION_COPY.corrected : answer.source === "derived" && answer.from.length > 0 && !quiet ? CLASSIFICATION_COPY.from(answer.from.length) : null;
  const line = quiet ? null : list === "sensitive-use" ? CLASSIFICATION_COPY.notAssessed : list === "technique" ? CLASSIFICATION_COPY.techniques : null;
  // CL-10: how big the models are, only where their makers say.
  const sizes = list === "stack" && !quiet ? (c.derived.stack?.models ?? []).map(sizeLine).filter((size): size is string => size !== null) : [];
  return { list, label: rowLabel(list), words: quiet ? answerWords({ ...answer, labels: [] }) : answer.labels.join(list === "autonomy" ? " · " : ", "), values: answer.values, quiet, missing: quiet && answer.state === null, mark, lines: line ? [line] : sizes, from: quiet ? [] : answer.from };
}

/** Every section a reader sees, in order. Made with is left out while it holds nothing; the others always say what is not recorded. */
export function readerSections(c: Classification): ReaderSection[] {
  const always = (lists: readonly List[]) => lists.map((list) => rowOf(c, list));
  const answered = (lists: readonly List[]) => always(lists).filter((row) => !row.quiet);
  const sections: ReaderSection[] = [
    { id: "about", title: CLASSIFICATION_COPY.about, rows: [...always(["field", "task", "built"]), ...answered([...ABOUT_MORE, "based-on"])] },
    { id: "made-with", title: CLASSIFICATION_COPY.madeWith, rows: answered(MADE_WITH) },
    { id: "using", title: CLASSIFICATION_COPY.using, rows: always(USING_ROWS) },
    { id: "rebuild", title: CLASSIFICATION_COPY.rebuild, rows: [...always(REBUILD_ROWS), ...answered(REBUILD_MORE)] },
    { id: "notices", title: CLASSIFICATION_COPY.notices, rows: always(NOTICE_ROWS) },
  ];
  return sections.filter((section) => section.rows.length > 0);
}
