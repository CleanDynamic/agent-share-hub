/* CA-16 P4: the values the Card suggests, by rule and never by a model.

   PURE. A suggestion is a list value the build's own words or tiles point at: the derivation (an image result suggests
   the Task "Create images"), and an exact match of the title, the summary and the prompts against a label or a search
   term. Nothing is chosen for the maker; a suggestion is a chip they can press.

   CL-03 Part 5: Subject and Task are the builder's (Decision 12), so a suggestion needs more than one word out of context.
   - A one-word match in the prompts counts only if the value also matches in the title or summary, or the word matches
     it in two or more prompts.
   - A match straight after a number or a `%` is a quantity ("36% charity rate"), and is skipped.
   - How a build was made (a web app, a script) never suggests a Task. */

import type { DerivedFacet, DerivedMap, Entry } from "./types";
import { isCustomEntry } from "./types";
import { TAXONOMY, valueOf, type Facet, type TaxonomyValue } from "./taxonomy";

export type SuggestFacet = "field" | "task" | "setting" | "data" | "stack";

/** One word the lists use that is too common to point at anything on its own. */
const COMMON = new Set(["data", "code", "app", "apps", "tool", "tools", "ai", "make", "build", "create", "web", "api", "search", "new", "free", "help", "text", "chat", "model", "models", "learning", "design", "game", "games", "work", "team", "test", "tests", "image", "images", "video", "audio", "music", "go", "pi", "tf", "ts", "js", "py", "rn", "r", "c", "ml", "ui", "ux", "sim", "ops", "dev", "net", "sql"]);

/**
 * What the derived values suggest for Task: a media result means its Create task. A Web app or a Script is how the
 * build was made, so it suggests nothing (CL-03). Classification and Extraction are AI functions now (`ai-function`,
 * which CL-06 works out); until then nothing derives them, so they suggest nothing.
 */
const TASK_FROM_DERIVED: readonly { facet: Facet | "ai-function"; value: string; task: string }[] = [
  { facet: "built", value: "image-set", task: "create.images" },
  { facet: "built", value: "video", task: "create.video" },
  { facet: "built", value: "audio", task: "create.audio-and-music" },
  { facet: "built", value: "document-or-report", task: "create.writing" },
  { facet: "built", value: "presentation", task: "create.presentations" },
  { facet: "built", value: "spreadsheet-or-data-model", task: "analyse.quantitative-analysis" },
  { facet: "built", value: "spreadsheet", task: "analyse.quantitative-analysis" },
  { facet: "ai-function", value: "classification", task: "organise.classifying-and-routing" },
  { facet: "ai-function", value: "information-extraction", task: "organise.extracting-data" },
  { facet: "technique", value: "evaluations", task: "assess.testing" },
  { facet: "technique", value: "retrieval-rag", task: "communicate.answering-questions" },
];

/** Words that point at the kind of data a build handles. */
const DATA_HINTS: readonly [RegExp, string][] = [
  [/\b(patients?|clinical|medical records?|diagnos\w+|nhs)\b/i, "health-data"],
  [/\b(pupils?|students?|children|child|school records?|gcse|safeguarding)\b/i, "student-or-child-data"],
  [/\b(invoices?|bank|payments?|transactions?|salary|payroll|mortgage)\b/i, "financial-data"],
  [/\b(confidential|contracts?|customer lists?|internal documents?|trade secrets?)\b/i, "confidential-business-data"],
  [/\b(open data|public data|government data)\b/i, "public-data-only"],
];

const NAMES = new Map<Facet, Map<string, { value: TaxonomyValue; label: boolean }[]>>();

function namesOf(facet: Facet) {
  let map = NAMES.get(facet);
  if (!map) {
    map = new Map();
    for (const value of TAXONOMY[facet]) {
      if (!value.selectable) continue;
      for (const [name, label] of [[value.label, true], ...value.searchTerms.map((s) => [s, false] as const)] as const) {
        const key = name.toLowerCase();
        const list = map.get(key) ?? [];
        list.push({ value, label });
        map.set(key, list);
      }
    }
    NAMES.set(facet, map);
  }
  return map;
}

const words = (text: string): string[] => text.toLowerCase().match(/[a-z0-9][a-z0-9+#.'%-]*[a-z0-9+#%]|[a-z0-9]/g) ?? [];

/** A word that is a quantity: "36", "36%", "2.5m", "£2,000" read as "2,000"'s digits. A match right after one is skipped. */
const isQuantity = (token: string | undefined): boolean => token !== undefined && /^\d/.test(token);
/** A word as the lists spell it: a trailing `%` belongs to the number before it, never to the word. */
const bare = (token: string) => token.replace(/%+$/, "");

interface Hit {
  value: TaxonomyValue;
  score: number;
  /** One-word matches only: the word. */
  word: string | null;
}

/** The values a text names, with how strongly: a label counts for more than a search term, and a repeat adds. */
function hitsIn(facet: Facet, text: string): Hit[] {
  const names = namesOf(facet);
  const tokens = words(text).map(bare);
  const out: Hit[] = [];
  for (let start = 0; start < tokens.length; start += 1) {
    if (isQuantity(tokens[start - 1])) continue;
    for (let length = 1; length <= 4 && start + length <= tokens.length; length += 1) {
      const gram = tokens.slice(start, start + length).join(" ");
      if (length === 1 && (gram.length < 3 || COMMON.has(gram))) continue;
      for (const hit of names.get(gram) ?? []) out.push({ value: hit.value, score: (hit.label ? 2 : 1) * length, word: length === 1 ? gram : null });
    }
  }
  return out;
}

export interface SuggestInput {
  /** The title and the summary: words here count on their own. */
  texts: readonly string[];
  /** The prompt texts: a one-word match here needs the title or summary, or a second prompt, to agree. */
  prompts?: readonly string[];
  derived?: DerivedMap;
  /** What the maker has already chosen: never suggested again. */
  chosen: readonly Entry[];
}

/** Up to `limit` values to suggest for one facet, best first. Nothing is ever pre-selected. */
export function suggestFor(facet: SuggestFacet, input: SuggestInput, limit = 3): TaxonomyValue[] {
  const taken = new Set(input.chosen.flatMap((entry) => (isCustomEntry(entry) ? [] : [entry.id])));
  const out: TaxonomyValue[] = [];
  const add = (value: TaxonomyValue | null) => {
    if (value && value.selectable && !taken.has(value.id) && !out.some((v) => v.id === value.id)) out.push(value);
  };
  const derivedOf = (list: string): DerivedFacet | undefined => (input.derived as Partial<Record<string, DerivedFacet>> | undefined)?.[list];

  if (facet === "task") {
    for (const hint of TASK_FROM_DERIVED) {
      if (derivedOf(hint.facet)?.values.includes(hint.value)) add(valueOf("task", hint.task));
    }
  }
  if (facet === "data") {
    const joined = [...input.texts, ...(input.prompts ?? [])].join("\n");
    for (const [pattern, id] of DATA_HINTS) if (pattern.test(joined)) add(valueOf("data", id));
  }

  const scores = new Map<string, { value: TaxonomyValue; score: number }>();
  const credit = (hit: Hit) => {
    const entry = scores.get(hit.value.id) ?? { value: hit.value, score: 0 };
    entry.score += hit.score;
    scores.set(hit.value.id, entry);
  };
  const inContext = new Set<string>();
  for (const text of input.texts) {
    for (const hit of hitsIn(facet, text.slice(0, 2000))) {
      inContext.add(hit.value.id);
      credit(hit);
    }
  }
  // A one-word prompt match waits until it is known whether the title, the summary or a second prompt agrees.
  const waiting = new Map<string, { hits: Hit[]; prompts: Set<number> }>();
  (input.prompts ?? []).forEach((prompt, index) => {
    for (const hit of hitsIn(facet, prompt.slice(0, 2000))) {
      if (hit.word === null) {
        credit(hit);
        continue;
      }
      const key = `${hit.value.id}|${hit.word}`;
      const entry = waiting.get(key) ?? { hits: [], prompts: new Set<number>() };
      entry.hits.push(hit);
      entry.prompts.add(index);
      waiting.set(key, entry);
    }
  });
  for (const { hits, prompts } of waiting.values()) {
    if (inContext.has(hits[0].value.id) || prompts.size >= 2) hits.forEach(credit);
  }
  [...scores.values()]
    .sort((a, b) => b.score - a.score || b.value.depth - a.value.depth || a.value.label.localeCompare(b.value.label))
    .forEach((hit) => add(hit.value));

  return out.slice(0, limit);
}
