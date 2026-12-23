/* CA-16 P6: the two lines a build's card carries under its summary. CL-02: the Regulated area tag is gone; Sensitive use
   arrives in CL-04, chosen by the builder.

   PURE. The Gallery card, the Classification Card's preview and the build page all read these, so they cannot disagree.
   A build with no classification gives empty lines, and its card shows nothing new (P9).

   LINE ONE (mono): the first two Tools and stack values joined with " + ", then What was built, Role of AI, Skill
   needed. At most four items; a value that is not set is left out.
   LINE TWO: the most specific Field label, the primary Task, the first Setting. */

import { shownValues } from "./facets";
import { CUSTOM_PREFIX } from "./facets";
import { ancestorsOf, valueOf, type Facet, type List } from "./taxonomy";
import { withoutApprovalLines } from "./actionFacts";
import { isCustomEntry, type Classification, type Entry } from "./types";

export interface CardLines {
  line1: string[];
  line2: string[];
}

/** The label for a stored id, or the maker's own text for a custom one. */
export function labelFor(facet: List, id: string): string {
  if (id.startsWith(CUSTOM_PREFIX)) return id.slice(CUSTOM_PREFIX.length);
  return valueOf(facet, id)?.label ?? id;
}

const entryLabel = (facet: Facet, entry: Entry): string => (isCustomEntry(entry) ? entry.custom : labelFor(facet, entry.id));

/** Every Tools and stack value a build shows, derived first and then the maker's own, without repeats. */
export function stackValuesOf(c: Classification): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of shownValues(c, "stack").values) {
    const label = labelFor("stack", id);
    if (!seen.has(label.toLowerCase())) {
      seen.add(label.toLowerCase());
      out.push(label);
    }
  }
  for (const entry of c.declared.stack) {
    const label = entryLabel("stack", entry);
    if (!seen.has(label.toLowerCase())) {
      seen.add(label.toLowerCase());
      out.push(label);
    }
  }
  return out;
}

export function classificationLines(c: Classification | null | undefined): CardLines {
  if (!c) return { line1: [], line2: [] };
  const line1: string[] = [];
  const stack = stackValuesOf(c).slice(0, 2);
  if (stack.length > 0) line1.push(stack.join(" + "));
  for (const facet of ["built", "role", "skill"] as const) {
    const first = shownValues(c, facet).values[0];
    if (first) line1.push(labelFor(facet, first));
  }

  const line2: string[] = [];
  const field = c.declared.field[0];
  if (field) line2.push(entryLabel("field", field));
  const task = c.declared.task.find((entry) => entry.primary) ?? c.declared.task[0];
  if (task) line2.push(entryLabel("task", task));
  const setting = c.declared.setting[0];
  if (setting) line2.push(entryLabel("setting", setting));

  return { line1: line1.slice(0, 4), line2 };
}

/** Synth 07: the facts of a build as plain text parts: What was built, Role of AI, Skill needed. No stack. Empty when not classified. */
export function classificationFacts(c: Classification | null | undefined): string[] {
  if (!c) return [];
  const out: string[] = [];
  for (const facet of ["built", "role", "skill"] as const) {
    const first = shownValues(c, facet).values[0];
    if (first) out.push(labelFor(facet, first));
  }
  return out;
}

/* ── CL-07 Part 1b: the two lines a card carries, and one notice (Decision 13) ── */

export interface CardLine {
  /** The main result, the two pinned tools, Code changes. */
  line1: string[];
  /** Subject, Task, and Use context when it adds something. */
  line2: string[];
  /** At most one. */
  notice: string | null;
}

export const NOTICE_COPY = {
  sensitive: (use: string) => `Sensitive use: ${use.charAt(0).toLowerCase()}${use.slice(1)}`,
  paid: "Paid service",
  needsAi: "Needs AI when used",
} as const;

const PAID = ["paid-subscription-required", "usage-charges-apply", "one-off-purchase-required"];
/** Words that say nothing about a use on their own. */
const SMALL_WORDS = new Set(["and", "or", "the", "of", "for", "services"]);
const wordsOf = (label: string): string[] => label.toLowerCase().split(/[^a-z]+/).filter((word) => word && !SMALL_WORDS.has(word));
/** The subjects a use context would only say again, where no word is shared. */
const SAME_USE: Readonly<Record<string, string>> = { "teaching-and-learning": "education" };

/** What a list says now: the builder's correction, their own answer, then the steps'. */
const saidOf = (c: Classification, list: List, entries: readonly Entry[]): string[] => {
  const disputed = c.disputes[list]?.values ?? [];
  if (disputed.length > 0) return disputed;
  if (entries.length > 0) return entries.map((entry) => (isCustomEntry(entry) ? `${CUSTOM_PREFIX}${entry.custom}` : entry.id));
  return c.derived[list]?.values ?? [];
};

/**
 * The two card lines and the one notice. `build.mainKind` is the main result's kind (`mainKindOf`); without it, the first
 * What was built value, which `derive.ts` writes main result first. An empty slot is left out, never padded.
 */
export function cardLines(c: Classification | null | undefined, build: { mainKind?: string | null } = {}): CardLine {
  if (!c) return { line1: [], line2: [], notice: null };
  const d = c.declared;
  const first = (list: List, entries: readonly Entry[] = []): string | null => {
    const id = saidOf(c, list, entries)[0];
    return id ? labelFor(list, id) : null;
  };

  const relations = c.derived.stack?.relations ?? {};
  const own = d.stack.map((tool) => ({ label: entryLabel("stack", tool), tool }));
  const pinned = own.filter(({ tool }) => tool.pinned).map(({ label }) => label);
  const required = [
    ...own.filter(({ tool }) => tool.relation === "required").map(({ label }) => label),
    ...Object.keys(relations).filter((id) => relations[id] === "required").map((id) => labelFor("stack", id)),
  ];
  const tools = [...new Set(pinned.length > 0 ? pinned : required)].slice(0, 2);
  const kind = build.mainKind ? labelFor("built", build.mainKind) : first("built");
  const line1 = [kind, ...tools, first("code-changes", d.code_changes)].filter((part): part is string => Boolean(part));

  const field = d.field[0];
  const task = d.task.find((entry) => entry.primary) ?? d.task[0];
  const line2: string[] = [];
  if (field) line2.push(entryLabel("field", field));
  if (task) line2.push(entryLabel("task", task));
  const use = d.use_context[0];
  if (use) {
    const label = labelFor("use-context", isCustomEntry(use) ? `${CUSTOM_PREFIX}${use.custom}` : use.id);
    const path = field && !isCustomEntry(field) ? [field.id, ...ancestorsOf(field.id, "field")] : [];
    const subject = new Set([...(field ? wordsOf(entryLabel("field", field)) : []), ...path.flatMap((id) => wordsOf(labelFor("field", id)))]);
    const repeats = wordsOf(label).some((word) => subject.has(word)) || (!isCustomEntry(use) && path.includes(SAME_USE[use.id] ?? " "));
    if (!repeats) line2.push(label);
  }

  const sensitive = d.sensitive_use[0];
  const act = c.disputes.autonomy ? undefined : withoutApprovalLines(c.derived.autonomy?.actions)[0];
  const notice = sensitive
    ? NOTICE_COPY.sensitive(labelFor("sensitive-use", isCustomEntry(sensitive) ? `${CUSTOM_PREFIX}${sensitive.custom}` : sensitive.id))
    : saidOf(c, "payment", d.payment).some((id) => PAID.includes(id))
      ? NOTICE_COPY.paid
      : (act ?? (saidOf(c, "ai-when-used", d.ai_when_used).includes("ai-needed-when-used") ? NOTICE_COPY.needsAi : null));
  return { line1, line2, notice };
}
