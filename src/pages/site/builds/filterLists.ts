/* CL-08: the filters of "About the build", pure: which lists there are, what each is called, what it offers, and what
   "Find a filter" finds. The values are the register's (`taxonomy.ts`) and the searches its bridges (`bridges.ts`).

   A key is `<list>:<id>`, as `computeFacets` writes it, so a filter never holds a value of its own. */

import { CONSEQUENTIAL } from "@/lib/classify/actionFacts";
import { bridgeFor, type BridgeValue } from "@/lib/classify/bridges";
import { ACTION_KEY, SENDS_NOTHING, actionLabel } from "@/lib/classify/facets";
import { LISTS, LIST_LABEL, RECORD_LISTS, isList, valueOf, type List, type TaxonomyValue } from "@/lib/classify/taxonomy";

import type { FilterSection, WordOption, WordSection } from "./BuildsFiltersView";

export const FILTER_COPY = {
  about: "About the build",
  result: "Result",
  subject: "Subject",
  tools: "Tools",
  usedFor: "Used for",
  anyRole: "Any role",
  rebuild: "To rebuild",
  actions: "Actions without approval",
  aiWhenUsed: "AI when used",
  model: "Model",
  related: "Related",
} as const;

/** The three answers the filter's own words shorten: its section already says "when used". */
const SHORT_LABEL: Readonly<Record<string, string>> = {
  "ai-when-used:ai-needed-when-used": "Needs AI",
  "ai-when-used:ai-optional-when-used": "AI optional",
  "ai-when-used:no-ai-needed-when-used": "No AI needed",
};

/** To rebuild: one answer of each of three lists. Only the builder's own answer writes these keys (`BUILDER_ONLY`). */
export const REBUILD_KEYS = ["code-changes:no-code-changes-needed", "payment:no-paid-service-required", "setup:no-setup-beyond-an-account"] as const;
const REBUILD_LISTS: readonly List[] = ["code-changes", "payment", "setup"];

/** Actions without approval, Sends nothing first. */
const ACTION_KEYS = [SENDS_NOTHING, ...CONSEQUENTIAL].map((id) => `${ACTION_KEY}:${id}`);

/** The heading of the training techniques, which "For ML builds" has as a filter of its own. */
const TRAINING = "training-and-adaptation";

export interface MoreList {
  id: string;
  name: string;
  lists: readonly List[];
  /** The part of the list it holds; absent: all of it. */
  holds?: (value: TaxonomyValue) => boolean;
  /** Under "For ML builds". */
  ml?: true;
}

const isTraining = (value: TaxonomyValue) => value.id === TRAINING || value.parent === TRAINING;

/** The lists behind More, in order. */
export const MORE_LISTS: readonly MoreList[] = [
  { id: "task", name: "Task", lists: ["task"] },
  { id: "use-context", name: "Use context", lists: ["use-context"] },
  { id: "inputs-outputs", name: "Inputs and outputs", lists: ["input", "output"] },
  { id: "technique", name: "Techniques", lists: ["technique"], holds: (value) => !isTraining(value) },
  { id: "method", name: "How it was built", lists: ["method"] },
  { id: "where-it-ran", name: "Where it ran", lists: ["where-it-ran"] },
  { id: "app-pattern", name: "App pattern", lists: ["app-pattern"] },
  { id: "stage", name: "Stage", lists: ["stage"] },
  { id: "information", name: "Information", lists: ["information"] },
  { id: "sensitive-use", name: "Sensitive use", lists: ["sensitive-use"] },
  { id: "content-notices", name: "Content notices", lists: ["content-notices"] },
  { id: "reuse-terms", name: "Reuse terms", lists: ["reuse-terms"] },
  { id: "organisation-type", name: "Organisation type", lists: ["organisation-type"] },
  { id: "lifecycle", name: "Lifecycle", lists: ["lifecycle"], ml: true },
  { id: "training", name: "Training", lists: ["technique"], holds: isTraining, ml: true },
  { id: "compute", name: "Compute", lists: ["compute"], ml: true },
  { id: "model-access", name: "Weights access", lists: ["model-access"], ml: true },
  // CL-10: the architecture of the models used, from their makers' documentation.
  { id: "backbone", name: "Model backbone", lists: ["backbone"], ml: true },
  { id: "generative-process", name: "Generative process", lists: ["generative-process"], ml: true },
  { id: "sequence-structure", name: "Sequence structure", lists: ["sequence-structure"], ml: true },
  { id: "parameter-organisation", name: "Parameter organisation", lists: ["parameter-organisation"], ml: true },
  { id: "based-on", name: "Based on", lists: ["based-on"], ml: true },
];

const LIST_NAME: ReadonlyMap<string, string> = new Map<string, string>([
  ["built", FILTER_COPY.result],
  ["field", FILTER_COPY.subject],
  ["stack", FILTER_COPY.tools],
  ["tool-role", FILTER_COPY.usedFor],
  [ACTION_KEY, FILTER_COPY.actions],
  ["ai-when-used", FILTER_COPY.aiWhenUsed],
  ...REBUILD_LISTS.map((list) => [list, FILTER_COPY.rebuild] as const),
  ...MORE_LISTS.flatMap((more) => (more.holds || more.lists.length > 1 ? [] : more.lists.map((list) => [list, more.name] as const))),
]);

const listOf = (key: string): string => key.slice(0, key.indexOf(":"));
const idOf = (key: string): string => key.slice(key.indexOf(":") + 1);
const valueOfKey = (key: string): TaxonomyValue | null => {
  const list = listOf(key);
  return isList(list) ? valueOf(list, idOf(key)) : null;
};

/** What the filter a key belongs to is called: on its chip, and over what a search finds. */
export function filterNameOf(key: string): string {
  const list = listOf(key);
  if (list === "technique" && valueOfKey(key) && isTraining(valueOfKey(key)!)) return "Training";
  return LIST_NAME.get(list) ?? (isList(list) ? LIST_LABEL[list] : list);
}

/** A key's own words. */
export function filterLabelOf(key: string): string {
  if (SHORT_LABEL[key]) return SHORT_LABEL[key];
  return (listOf(key) === ACTION_KEY ? actionLabel(idOf(key)) : valueOfKey(key)?.label) ?? key;
}

/* ── the sections ── */

export type Counts = Readonly<Record<string, number>>;

const offered = (value: TaxonomyValue): boolean => !value.legacy;
const isOffered = (key: string): boolean => listOf(key) === ACTION_KEY || !valueOfKey(key)?.legacy;

function optionOf(key: string, counts: Counts, chosen: readonly string[]): WordOption {
  return { key, label: filterLabelOf(key), count: counts[key] ?? 0, checked: chosen.includes(key), ...(listOf(key) === "stack" ? { stack: idOf(key) } : null) };
}

/** Most used first, then by name. */
const byUse = (a: WordOption, b: WordOption): number => (b.count ?? 0) - (a.count ?? 0) || a.label.localeCompare(b.label);

/** A list's keys: the values it offers that pass. */
const keysOfList = (list: List, holds: (value: TaxonomyValue) => boolean = () => true): string[] => LISTS[list].flatMap((value) => (offered(value) && holds(value) ? [`${list}:${value.id}`] : []));

const RESULT_KEYS = keysOfList("built", (value) => value.selectable);
/** The register's headings: the first two levels. The third, the specialist one, is found by "Find a filter". */
const SUBJECT_KEYS = keysOfList("field", (value) => value.depth <= 1);
const TOOL_KEYS = keysOfList("stack", (value) => value.selectable);
const ROLE_KEYS = keysOfList("tool-role");
const AI_KEYS = keysOfList("ai-when-used");

const heldIn = (chosen: readonly string[], lists: readonly string[]): string[] => chosen.filter((key) => lists.includes(listOf(key)) && isOffered(key));

/** The `n` most used of a list, and the ones that are on. */
function resting(all: readonly string[], n: number, lists: readonly string[], counts: Counts, chosen: readonly string[]): WordOption[] {
  const used = all.map((key) => optionOf(key, counts, chosen)).filter((option) => (option.count ?? 0) > 0).sort(byUse).slice(0, n);
  const more = heldIn(chosen, lists).filter((key) => !used.some((option) => option.key === key)).map((key) => optionOf(key, counts, chosen)).sort(byUse);
  return [...used, ...more];
}

const everyOption = (all: readonly string[], counts: Counts, chosen: readonly string[]): WordOption[] => all.map((key) => optionOf(key, counts, chosen)).sort(byUse);

const word = (id: string, name: string, options: readonly WordOption[], extra: Partial<WordSection> = {}): WordSection => ({ kind: "word", id, name, group: FILTER_COPY.about, options, ...extra });

/** A list behind More: the values with builds and the ones that are on; null while there are neither. */
function moreSection(more: MoreList, counts: Counts, chosen: readonly string[]): WordSection | null {
  const options = more.lists.flatMap((list) =>
    keysOfList(list, more.holds)
      .map((key) => optionOf(key, counts, chosen))
      .filter((option) => option.checked || ((option.count ?? 0) > 0 && valueOfKey(option.key)?.selectable))
      .sort(byUse)
      .map((option) => (more.lists.length > 1 ? { ...option, under: LIST_LABEL[list] } : option)),
  );
  return options.length === 0 ? null : word(more.id, more.name, options, { place: more.ml ? "ml" : "more" });
}

/** "About the build": the six filters, then the lists behind More. */
export function aboutSections(counts: Counts, chosen: readonly string[], toolsAll: boolean): WordSection[] {
  const fixed = (keys: readonly string[], lists: readonly string[]) => [...keys, ...heldIn(chosen, lists).filter((key) => !keys.includes(key))].map((key) => optionOf(key, counts, chosen));
  const role = chosen.find((key) => listOf(key) === "tool-role") ?? null;
  const covered = new Set<string>(["built", "field", "stack", "tool-role", ACTION_KEY, "ai-when-used", ...REBUILD_LISTS, ...MORE_LISTS.flatMap((more) => more.lists)]);
  /* A list with no filter of its own (one a search found, or one from an older link) is under More while a value of it is on. */
  const others = [...new Set(chosen.map(listOf))].filter((list): list is List => !covered.has(list) && isList(list));
  return [
    word("built", FILTER_COPY.result, resting(RESULT_KEYS, 4, ["built"], counts, chosen), { all: { by: "show", options: everyOption(RESULT_KEYS, counts, chosen) } }),
    word("field", FILTER_COPY.subject, resting(SUBJECT_KEYS, 3, ["field"], counts, chosen), { all: { by: "search", options: everyOption(SUBJECT_KEYS, counts, chosen) } }),
    word("stack", FILTER_COPY.tools, resting(TOOL_KEYS, 3, ["stack"], counts, chosen), { tools: { all: toolsAll, role, roles: ROLE_KEYS.map((key) => ({ value: key, label: filterLabelOf(key) })) } }),
    word("rebuild", FILTER_COPY.rebuild, fixed(REBUILD_KEYS, REBUILD_LISTS)),
    word("actions", FILTER_COPY.actions, ACTION_KEYS.map((key) => optionOf(key, counts, chosen)).filter((option) => option.key !== `${ACTION_KEY}:controls-devices` || option.checked || (option.count ?? 0) > 0)),
    word("ai-when-used", FILTER_COPY.aiWhenUsed, fixed(AI_KEYS, ["ai-when-used"])),
    ...MORE_LISTS.flatMap((more) => moreSection(more, counts, chosen) ?? []),
    ...others.flatMap((list) => {
      const options = heldIn(chosen, [list]).map((key) => optionOf(key, counts, chosen));
      return options.length > 0 ? [word(list, LIST_LABEL[list], options, { place: "more" })] : [];
    }),
  ];
}

/* ── Find a filter ── */

/** The lists the register's own replaced, and the scale CL-06's lines replaced: they are not searched. */
const FIND_LISTS: readonly List[] = [...new Set<List>(["built", "field", "stack", ...MORE_LISTS.flatMap((more) => more.lists), ...RECORD_LISTS])];

/** The most values of one filter a search lists. */
const FOUND_MAX = 12;

/** One row of what a search found. Pressing it sets every key, or takes them all off. */
export interface FoundRow {
  label: string;
  keys: readonly string[];
  count?: number;
  checked: boolean;
  stack?: string;
  /** A value of a filter that is not a list (Model, Shape, Patterns): the filter it is toggled in. */
  sectionId?: string;
}

export interface FoundBlock {
  name: string;
  rows: readonly FoundRow[];
}

export interface Found {
  /** The filters whose name holds the words, drawn whole. */
  sections: readonly FilterSection[];
  blocks: readonly FoundBlock[];
}

const keyOf = (value: BridgeValue): string => `${value.list}:${value.id}`;

function foundRow(keys: readonly string[], counts: Counts, chosen: readonly string[], label = keys.map(filterLabelOf).join(" · ")): FoundRow {
  const one = keys.length === 1 ? keys[0] : null;
  return { label, keys, checked: keys.every((key) => chosen.includes(key)), ...(one ? { count: counts[one] ?? 0 } : null), ...(one && listOf(one) === "stack" ? { stack: idOf(one) } : null) };
}

/** What a search the register names finds, or null. Nothing here is set: each row waits to be pressed. */
function bridgeBlocks(query: string, counts: Counts, chosen: readonly string[]): FoundBlock[] | null {
  const bridge = bridgeFor(query);
  if (!bridge) return null;
  const related = bridge.related.length > 0 ? [{ name: FILTER_COPY.related, rows: bridge.related.map((value) => foundRow([keyOf(value)], counts, chosen)) }] : [];
  if (bridge.kind === "disambiguation") return [{ name: bridge.query, rows: bridge.choices.map((choice) => foundRow([keyOf(choice.sets)], counts, chosen, choice.label)) }, ...related];
  if (bridge.sets.length === 0) return related;
  const keys = bridge.sets.map(keyOf);
  return [{ name: [...new Set(keys.map(filterNameOf))].join(" · "), rows: [foundRow(keys, counts, chosen)] }, ...related];
}

/** How well some words match a value: 0 its label starts with them, 1 a search term does, 2 the label holds them, 3 a term does; -1 not at all. */
function matchRank(label: string, terms: readonly string[], query: string): number {
  const [name, words] = [label.toLowerCase(), terms.map((term) => term.toLowerCase())];
  if (name.startsWith(query)) return 0;
  if (words.some((term) => term.startsWith(query))) return 1;
  if (name.includes(query)) return 2;
  return words.some((term) => term.includes(query)) ? 3 : -1;
}

const norm = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, " ");

/** The options of a list whose label or search terms hold the words, best first. An empty search finds none. */
export function matching(options: readonly WordOption[], search: string): WordOption[] {
  const query = norm(search);
  if (!query) return [];
  return options
    .map((option) => ({ option, rank: matchRank(option.label, valueOfKey(option.key)?.searchTerms ?? [], query) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank || byUse(a.option, b.option))
    .map((entry) => entry.option);
}

/**
 * "Find a filter": a search the register names is answered as it says (its value, the one row that sets both filters, the short
 * choice, or what is related); any other finds the filters by name and the values of every list by label and search term.
 */
export function findFilters(search: string, sections: readonly FilterSection[], counts: Counts | null, chosen: readonly string[]): Found {
  const query = norm(search);
  if (!query) return { sections: [], blocks: [] };
  const named = sections.filter((section) => section.name.toLowerCase().includes(query));
  const bridged = counts ? bridgeBlocks(query, counts, chosen) : null;
  if (bridged) return { sections: [], blocks: bridged };
  const blocks = new Map<string, FoundRow[]>();
  const put = (name: string, row: FoundRow) => {
    if (named.some((section) => section.name === name)) return;
    const rows = blocks.get(name) ?? [];
    if (rows.length < FOUND_MAX) rows.push(row);
    blocks.set(name, rows);
  };
  if (counts) {
    const keys = [...FIND_LISTS.flatMap((list) => keysOfList(list)), ...ACTION_KEYS];
    for (const option of matching(keys.map((key) => optionOf(key, counts, chosen)), query)) put(filterNameOf(option.key), foundRow([option.key], counts, chosen));
  }
  for (const section of sections) {
    if (section.kind !== "word" || section.options.some((option) => option.key.includes(":"))) continue;
    for (const option of matching(section.options, query)) put(section.name, { label: option.label, keys: [option.key], count: option.count, checked: option.checked, sectionId: section.id });
  }
  return { sections: named, blocks: [...blocks].map(([name, rows]) => ({ name, rows })) };
}
