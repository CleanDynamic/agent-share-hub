/* CA-16 P2, CL-04: what is computed from a classification: its `facets` array and the old `shape`.

   PURE. The `facets` array is rebuilt from `classification` on every save, so it can never disagree with it. */

import type { BuildShape } from "@/lib/build/types";

import { ACTION_COPY, CONSEQUENTIAL } from "./actionFacts";
import { emptyClassification, readClassification } from "./record";
import { ancestorsOf, DERIVED_FACETS, isKnown, isList, valueOf, type List } from "./taxonomy";
import { DECLARED_LISTS, isCustomEntry, type Classification, type DeclaredListKey, type Entry, type Provenance } from "./types";

export const CUSTOM_PREFIX = "custom:";

/* CL-04: the reader is `record.ts`; these names stay so older imports work. */
export { emptyClassification, readClassification };

const DECLARED_KEYS = Object.keys(DECLARED_LISTS) as DeclaredListKey[];

/** True when the maker has said anything, or a derived value is stored. */
export const hasClassification = (c: Classification): boolean => {
  const d = c.declared;
  const lists = [d.field, d.task, d.setting, d.data, d.stack, d.cost_estimates, d.language, ...DECLARED_KEYS.map((key) => d[key])];
  return lists.some((list) => list.length > 0) || d.age !== null || d.organisation_size !== null || Object.keys(d.states).length > 0 || Object.keys(c.derived).length > 0 || Object.keys(c.disputes).length > 0;
};

/** A derived list's values after any correction: the corrected values replace the derived ones (any list, Decision 10). */
export function shownValues(c: Classification, list: List): { values: string[]; provenance: Provenance } {
  const dispute = c.disputes[list];
  if (dispute && dispute.values.length > 0) return { values: dispute.values, provenance: "stated" };
  const derived = c.derived[list]?.values ?? [];
  return { values: derived, provenance: derived.length > 0 ? "derived" : "none" };
}

/** CL-04: a key is written for a value its list knows and offers; never a custom entry, a state or a legacy value. */
const add = (out: Set<string>, list: List, id: string) => {
  if (id.startsWith(CUSTOM_PREFIX)) return;
  const value = valueOf(list, id);
  if (value && !value.legacy) out.add(`${list}:${id}`);
};

/**
 * A value and every ancestor of it, walked up `parent` and `parents`: a Field brings its Domain or Area, a Task its group, a
 * Setting its group, a tool its group. A legacy value writes no key of its own, but its headings that are still offered
 * are written, so an old build is still found under them.
 */
const addWithAncestors = (out: Set<string>, list: List, id: string) => {
  if (!valueOf(list, id)) return;
  add(out, list, id);
  for (const ancestor of ancestorsOf(id, list)) add(out, list, ancestor);
};

const idsOf = (entries: readonly Entry[]): string[] => entries.flatMap((entry) => (isCustomEntry(entry) ? [] : [entry.id]));

/**
 * The `facets` array: `<list>:<id>`. A value brings every ancestor, so filtering by an Area or a Domain finds everything
 * beneath it, and a group's count is the number of builds and not a sum. A dispute replaces the derived value.
 *
 * CL-04: every list the build answers is written, and a tool's role as `tool-role:<id>`. Never written: a state (they
 * are kept apart, in `declared.states`), a custom entry, a legacy value, or a tool that is only `mentioned`.
 */
export function computeFacets(c: Classification): string[] {
  const out = new Set<string>();
  const { declared } = c;
  for (const list of ["field", "task", "setting"] as const) for (const id of idsOf(declared[list])) addWithAncestors(out, list, id);
  for (const tool of declared.stack) {
    if (tool.relation === "mentioned") continue;
    if (!isCustomEntry(tool)) addWithAncestors(out, "stack", tool.id);
    if (tool.role) add(out, "tool-role", tool.role);
  }
  for (const id of idsOf(declared.data)) add(out, "data", id);
  if (declared.age) add(out, "age", declared.age);
  for (const key of DECLARED_KEYS) for (const id of idsOf(declared[key])) addWithAncestors(out, DECLARED_LISTS[key], id);
  const derivedLists = new Set<List>([...DERIVED_FACETS, ...(Object.keys(c.derived) as List[]), ...(Object.keys(c.disputes) as List[])]);
  for (const list of derivedLists) {
    if (!isList(list)) continue;
    const shown = shownValues(c, list);
    if (shown.provenance === "derived" && BUILDER_ONLY.includes(list)) continue;
    const relations = shown.provenance === "derived" ? c.derived[list]?.relations : undefined;
    for (const id of shown.values) if (relations?.[id] !== "mentioned") addWithAncestors(out, list, id);
  }
  // CL-06: what the result can do with no approval, unless the builder corrected it.
  const acts = c.disputes.autonomy ? undefined : c.derived.autonomy;
  for (const fact of acts?.actions ?? []) if (fact.approval === "without" && CONSEQUENTIAL.includes(fact.group)) out.add(`${ACTION_KEY}:${fact.group}`);
  if (acts?.sends_nothing) out.add(`${ACTION_KEY}:${SENDS_NOTHING}`);
  return [...out].sort();
}

/** The filter keys of CL-06's lines: `action:sends-messages`, `action:sends-nothing`. */
export const ACTION_KEY = "action";
export const SENDS_NOTHING = "sends-nothing";

/** CL-08 (Decision 9): what a rebuild needs is only ever the builder's answer. A worked-out value here writes no key. */
export const BUILDER_ONLY: readonly List[] = ["code-changes", "payment", "setup"];

/** CL-08: the words of an `action:` key, or null for one that is not a filter. */
export function actionLabel(id: string): string | null {
  if (id === SENDS_NOTHING) return ACTION_COPY.sendsNothing;
  const group = CONSEQUENTIAL.find((one) => one === id);
  return group ? ACTION_COPY.group[group] : null;
}

/** CL-08: a key the filters may ask `facets` for: a value of any list, or one of the `action:` keys. */
export function isFacetKey(key: string): boolean {
  const at = key.indexOf(":");
  if (at < 1) return false;
  const [list, id] = [key.slice(0, at), key.slice(at + 1)];
  return list === ACTION_KEY ? actionLabel(id) !== null : isList(list) && isKnown(list, id);
}

const SHAPE_OF_BUILT: Record<string, BuildShape> = {
  "web-app": "app",
  "mobile-app": "app",
  game: "app",
  "autonomous-agent": "agent",
  "multi-agent-system": "agent",
  "automation-workflow": "workflow",
  "prompt-library": "prompt",
  dataset: "dataset",
  "image-set": "media",
  video: "media",
  audio: "media",
};

/** The old `shape` a What was built value gives, or null to leave `shape` unchanged. The first value that maps wins. */
export function shapeFromBuilt(built: readonly string[]): BuildShape | null {
  for (const id of built) if (SHAPE_OF_BUILT[id]) return SHAPE_OF_BUILT[id];
  return null;
}

/** The custom entries of a classification, as `{ facet, text }`, for review. */
export function customEntriesOf(c: Classification): { facet: List; text: string }[] {
  const out: { facet: List; text: string }[] = [];
  for (const facet of ["field", "task", "setting", "data", "stack"] as const) {
    for (const entry of c.declared[facet]) if (isCustomEntry(entry)) out.push({ facet, text: entry.custom });
  }
  for (const key of DECLARED_KEYS) for (const entry of c.declared[key]) if (isCustomEntry(entry)) out.push({ facet: DECLARED_LISTS[key], text: entry.custom });
  for (const [facet, derived] of Object.entries(c.derived)) {
    for (const value of derived?.values ?? []) if (value.startsWith(CUSTOM_PREFIX)) out.push({ facet: facet as List, text: value.slice(CUSTOM_PREFIX.length) });
  }
  return out;
}
