// rebuildItems: a posted rebuild as the rebuild viewer reads it (VW-06). Pure.
//
// `changeSet` says what changed and `serialiseChangeSet` says it in words; nothing here decides either. The items are the steps the
// rebuild changed, added or took out, in the rebuild's order. A step that only moved, and a session's own facts, are lines in the
// list and no item: neither has a before and after to read.
//
// Only a step's own words are marked against the other build's. A change to anything else (a list, a setting, a link) is named, since
// its stored form is not something to read. Words a builder kept back are never drawn: code that is not shared is not, on either side.

import { modelLabel } from "@/lib/models/registry";
import { markChanges, type MarkedWord } from "@/lib/social/work";

import { changeSet, matchNodes, serialiseChangeSet, type FieldChange } from "./rebuild";
import { rebuildPairsOf } from "./rebuildStored";
import { groupPlaces, stepGroups } from "./stepGroups";
import type { BuildNode, BuildRecord, NodeTree } from "./types";

export interface VersionFact {
  key: string;
  label: string;
  words: MarkedWord[];
}

/** One build's step: its own words, then what else changed that reads as words. */
export interface RebuildVersion {
  words: MarkedWord[];
  facts: VersionFact[];
}

export interface RebuildItem {
  /** The original's node; the rebuild's own for a step it added. */
  id: string;
  /** The step's number in the rebuild, or in the original for one taken out. */
  number: string | null;
  type: string;
  /** False where the two were paired by their place alone (`matchNodes`). */
  sure: boolean;
  /** Null: the step is not in that build. */
  original: RebuildVersion | null;
  rebuild: RebuildVersion | null;
  /** What else changed, by name: "Approvals". */
  also: string[];
  /** The code is not shared in one of the two, so no lines are shown. */
  notShared: boolean;
}

export interface RebuildLine {
  key: string;
  number: string | null;
  words: string;
  /** Its place among the items; null for a line that is none. */
  at: number | null;
}

export interface RebuildReading {
  items: RebuildItem[];
  lines: RebuildLine[];
  /** Numbered steps with a change, of how many. */
  steps: { changed: number; of: number };
}

/** Where a step keeps its own words, the first it has. */
const WORDS = ["text", "system_prompt", "source", "instructions", "description", "summary"] as const;
/** The other fields that read as words. */
const FACTS: ReadonlySet<string> = new Set(["title", "note", "model", "tool", "purpose", ...WORDS]);

const payloadOf = (node: BuildNode): Record<string, unknown> => (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {});
const textOf = (payload: Record<string, unknown>, key: string): string => (typeof payload[key] === "string" ? (payload[key] as string).trim() : "");
const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children)]);
const keptBack = (payload: Record<string, unknown>): boolean => payload.shared === "none" || payload.not_shared === true;
/** "based_on" is read as "Based on" where the registry has no name for it. */
const named = ({ key, label }: FieldChange): string => {
  const words = (label === key ? key.replace(/_/g, " ") : label).trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const same = (text: string): MarkedWord[] => (text ? [{ text, mark: "same" }] : []);
const without = (words: readonly MarkedWord[], mark: MarkedWord["mark"]): MarkedWord[] => words.filter((word) => word.mark !== mark);

function versionsOf(before: BuildNode, after: BuildNode, fields: readonly FieldChange[]): Pick<RebuildItem, "original" | "rebuild" | "also" | "notShared"> {
  const [was, now] = [payloadOf(before), payloadOf(after)];
  const notShared = keptBack(was) || keptBack(now);
  const main = notShared ? undefined : WORDS.find((key) => textOf(was, key) || textOf(now, key));
  const marked = main ? markChanges(textOf(was, main), textOf(now, main)) : [];
  const original: RebuildVersion = { words: without(marked, "added"), facts: [] };
  const rebuild: RebuildVersion = { words: without(marked, "removed"), facts: [] };
  const also: string[] = [];
  for (const field of fields) {
    if (field.key === main) continue;
    const reads = FACTS.has(field.key) && !(notShared && field.key !== "title" && field.key !== "note");
    if (!reads) {
      const name = named(field);
      if (!also.includes(name)) also.push(name);
      continue;
    }
    const say = (value: string | null) => (value === null ? "" : field.key === "model" ? modelLabel(value) : value);
    const words = markChanges(say(field.before), say(field.after));
    const label = named(field);
    if (field.before !== null) original.facts.push({ key: field.key, label, words: without(words, "added") });
    if (field.after !== null) rebuild.facts.push({ key: field.key, label, words: without(words, "removed") });
  }
  return { original, rebuild, also, notShared };
}

/** A step only one of the two has: its words as they are. */
function whole(node: BuildNode): { version: RebuildVersion; notShared: boolean } {
  const payload = payloadOf(node);
  const notShared = keptBack(payload);
  const main = notShared ? undefined : WORDS.find((key) => textOf(payload, key));
  const title = (node.title ?? "").trim();
  return { version: { words: same(main ? textOf(payload, main) : ""), facts: title ? [{ key: "title", label: "Title", words: same(title) }] : [] }, notShared };
}

/** What the rebuild changed, first to last. No items: it changed no step. */
export function rebuildReadingOf(source: BuildRecord, rebuild: BuildRecord): RebuildReading {
  const changes = changeSet(source, rebuild);
  const matching = matchNodes(source.tree, rebuild.tree, rebuildPairsOf((rebuild.build as { making?: unknown }).making));
  const [sources, drafts] = [flat(source.tree), flat(rebuild.tree)];
  const sourceById = new Map(sources.map((node) => [node.id, node]));
  const draftById = new Map(drafts.map((node) => [node.id, node]));
  const place = new Map(drafts.map((node, at) => [node.id, at]));
  const sure = new Map(matching.pairs.map((pair) => [pair.draft.id, pair.sure]));
  const numbers = changes.places ?? { draft: {}, source: {}, moved: [] };

  const found: { at: number; item: RebuildItem; line: string }[] = [];
  for (const change of changes.changed) {
    const [before, after] = [sourceById.get(change.source_node_id), draftById.get(change.node_id)];
    if (!before || !after) continue;
    found.push({ at: place.get(after.id) ?? 0, line: `changed:${after.id}`, item: { id: before.id, number: numbers.draft[after.id] ?? null, type: after.type, sure: sure.get(after.id) ?? true, ...versionsOf(before, after, change.fields) } });
  }
  for (const { node_id } of changes.added) {
    const node = draftById.get(node_id);
    if (!node) continue;
    const { version, notShared } = whole(node);
    found.push({ at: place.get(node_id) ?? 0, line: `added:${node_id}`, item: { id: node_id, number: numbers.draft[node_id] ?? null, type: node.type, sure: true, original: null, rebuild: version, also: [], notShared } });
  }
  // A step taken out is read where it stood: after the last step before it that the rebuild still has.
  const out = new Set(changes.removed.map((node) => node.node_id));
  let after = -1;
  sources.forEach((node, at) => {
    const kept = matching.draftBySource.get(node.id);
    if (kept) after = place.get(kept) ?? after;
    if (!out.has(node.id)) return;
    const { version, notShared } = whole(node);
    found.push({ at: after + (at + 1) / (sources.length + 2), line: `removed:${node.id}`, item: { id: node.id, number: numbers.source[node.id] ?? null, type: node.type, sure: true, original: version, rebuild: null, also: [], notShared } });
  });
  found.sort((a, b) => a.at - b.at);

  const said = new Map(serialiseChangeSet(changes).map((line) => [line.key, line.text]));
  const items = found.map(({ item }) => item);
  const lines: RebuildLine[] = found.map(({ item, line }, at) => {
    // A step that moved and changed is said once, as the move.
    const key = said.has(line) ? line : line.replace(/^changed:/, "moved:");
    return { key, number: item.number, words: said.get(key) ?? "", at };
  });
  const shown = new Set(lines.map((line) => line.key));
  for (const [key, words] of said) {
    if (shown.has(key) || !/^(moved|session):/.test(key)) continue;
    lines.push({ key, number: key.startsWith("moved:") ? (numbers.draft[key.slice("moved:".length)] ?? null) : null, words, at: null });
  }

  /* A step is one step however much of it changed. One taken out whole is counted with the original's. */
  const [draftPlaces, sourcePlaces] = [groupPlaces(stepGroups(rebuild.tree)), groupPlaces(stepGroups(source.tree))];
  const touched = new Set<string>();
  for (const { item } of found) {
    const own = item.rebuild ? (matching.draftBySource.get(item.id) ?? item.id) : null;
    const head = own ? draftPlaces.get(own)?.group.id : sourcePlaces.get(item.id)?.group.id;
    if (head) touched.add(own ? head : (matching.draftBySource.get(head) ?? `out:${head}`));
  }
  const gone = [...touched].filter((id) => id.startsWith("out:")).length;
  return { items, lines, steps: { changed: touched.size, of: new Set([...draftPlaces.values()].map(({ group }) => group.id)).size + gone } };
}
