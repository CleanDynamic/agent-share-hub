// CS-09b: what a rebuild stores, and the one sentence made from it.
//
// The first change is stored as DATA, never as a sentence: `{ kind, node_id, source_node_id, title, field }` (+ `type_label`, and
// the two values of a model swap). The sentence is written when it is shown, so a step's number is worked out from the build as it
// is now and stays right when steps are renumbered. The words are serialiseChangeSet's.
//
// Every read and write here works before the migration (supabase/migrations/20261204120000_cs09b_rebuilds_stored.sql) is applied:
// a column that is not there is not selected and not written, the way src/lib/social/comments.ts does for CS-07's columns.

import { supabase } from "@/integrations/supabase/client";
import type { ChangeSet, NodeChange, NodeRef } from "./rebuild";
import type { NodeTree } from "./types";

export type FirstChangeKind = "changed" | "added" | "removed" | "moved";

export interface FirstChange {
  kind: FirstChangeKind;
  /** The draft's node (the source's, for a removed one). */
  node_id: string;
  source_node_id: string | null;
  title: string | null;
  /** The first field that differs, for a changed step. */
  field: string | null;
  /** The registry's label for the step's type ("Prompt"). */
  type_label: string;
  /** A model swap, when both sides are named. */
  before?: string | null;
  after?: string | null;
}

/** What Post writes beside the note. */
export interface RebuildStored {
  rebuild_first_change: FirstChange | null;
  rebuild_light: boolean;
}

const VALUE_MAX = 60;
const clip = (value: string): string => {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length > VALUE_MAX ? `${flat.slice(0, VALUE_MAX - 1)}…` : flat;
};

/** The first entry of the change set, in serialiseChangeSet's order: changed, then added, then removed. Null when no step differs. */
export function firstChangeOf(changes: ChangeSet): FirstChange | null {
  const changed: NodeChange | undefined = changes.changed[0];
  if (changed) {
    const model = changed.fields.find((field) => field.key === "model");
    const swap = model && model.before && model.after ? { before: clip(model.before), after: clip(model.after) } : null;
    return {
      kind: "changed",
      node_id: changed.node_id,
      source_node_id: changed.source_node_id,
      title: changed.title,
      field: (swap ? model : changed.fields[0])?.key ?? null,
      type_label: changed.type_label,
      ...(swap ?? {}),
    };
  }
  const ref = (node: NodeRef, kind: "added" | "removed"): FirstChange => ({
    kind,
    node_id: node.node_id,
    source_node_id: null,
    title: node.title,
    field: null,
    type_label: node.type_label,
  });
  if (changes.added[0]) return ref(changes.added[0], "added");
  if (changes.removed[0]) return ref(changes.removed[0], "removed");
  return null;
}

export function storedOf(changes: ChangeSet): RebuildStored {
  return { rebuild_first_change: firstChangeOf(changes), // isLightRebuild's rule, held here so rebuild.ts can import this file: no step differs.
    rebuild_light: changes.added.length + changes.removed.length + changes.changed.length === 0 };
}

/** Read defensively: a row from before the migration, or a value another tool wrote, is null rather than a throw. */
export function readFirstChange(value: unknown): FirstChange | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw.kind !== "changed" && raw.kind !== "added" && raw.kind !== "removed" && raw.kind !== "moved") return null;
  if (typeof raw.node_id !== "string") return null;
  const text = (key: string): string | null => (typeof raw[key] === "string" && raw[key] ? (raw[key] as string) : null);
  return {
    kind: raw.kind,
    node_id: raw.node_id,
    source_node_id: text("source_node_id"),
    title: text("title"),
    field: text("field"),
    type_label: text("type_label") ?? "step",
    ...(text("before") ? { before: text("before") } : null),
    ...(text("after") ? { after: text("after") } : null),
  };
}

/** The step's number in the build as it is now: its place in tree order, from 1. Null when the step is gone. */
export function stepNumberOf(tree: readonly NodeTree[], nodeId: string): number | null {
  let n = 0;
  const walk = (nodes: readonly NodeTree[]): number | null => {
    for (const node of nodes) {
      n += 1;
      if (node.id === nodeId) return n;
      const inside = walk(node.children);
      if (inside !== null) return inside;
    }
    return null;
  };
  return walk(tree);
}

/**
 * "Δ Changed the prompt of Step 4 'Build the homepage'". Null before there is a first change.
 * `tree` is the rebuild's own tree as it is now; a step that is gone reads by its stored title, with no number.
 */
export function firstChangeLine(first: FirstChange | null, tree: readonly NodeTree[]): string | null {
  if (!first) return null;
  const label = first.type_label.toLowerCase();
  const number = stepNumberOf(tree, first.node_id);
  const name = first.title ? ` '${clip(first.title)}'` : "";
  const where = number === null ? "" : ` of Step ${number}`;
  if (first.kind === "changed") {
    if (first.field === "model" && first.before && first.after) return `Δ Swapped model: ${first.before} → ${first.after}${where ? ` in Step ${number}` : ""}`;
    return `Δ Changed the ${label}${where}${name}`;
  }
  if (first.kind === "added") {
    const article = /^[aeiou]/i.test(label) ? "an" : "a";
    return `Δ Added ${article} ${label}${number === null ? "" : ` as Step ${number}`}${name}`;
  }
  if (first.kind === "removed") return `Δ Removed the ${label}${name}`;
  return `Δ Moved the ${label}${name}${number === null ? "" : ` to Step ${number}`}`;
}

// ── the database, with the columns not yet there ──

function missingColumn(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error && (error.code === "42703" || error.code === "PGRST204" || error.code === "PGRST200"));
}

/** Whether the database has CS-09b's builds columns: null until a read or write has shown it. */
let storedColumns: boolean | null = null;
export const rebuildStoredColumns = (): boolean | null => storedColumns;
export function resetRebuildStoredColumns(): void {
  storedColumns = null;
}

/** Write the stored pair with the post. Returns false (and writes nothing) when the columns are not there yet. */
export async function writeRebuildStored(buildId: string, stored: RebuildStored): Promise<boolean> {
  if (storedColumns === false) return false;
  const { error } = await supabase.from("builds").update(stored as never).eq("id", buildId);
  if (missingColumn(error)) {
    storedColumns = false;
    return false;
  }
  if (error) throw error;
  storedColumns = true;
  return true;
}

/** The stored pair for some builds, by id. Empty until the migration is applied, and for rebuilds posted before it. */
export async function readRebuildStored(ids: readonly string[]): Promise<Map<string, { first: FirstChange | null; light: boolean }>> {
  const out = new Map<string, { first: FirstChange | null; light: boolean }>();
  if (ids.length === 0 || storedColumns === false) return out;
  const { data, error } = await supabase.from("builds").select("id, rebuild_first_change, rebuild_light").in("id", [...ids]);
  if (missingColumn(error)) {
    storedColumns = false;
    return out;
  }
  if (error) throw error;
  storedColumns = true;
  for (const row of (data ?? []) as unknown as { id: string; rebuild_first_change: unknown; rebuild_light: boolean }[]) {
    out.set(row.id, { first: readFirstChange(row.rebuild_first_change), light: row.rebuild_light === true });
  }
  return out;
}

// ── the builder's pairing decisions, kept on the draft's `making` ──

/** Draft node id -> the source node it is paired with, or null for "keep it as new". */
export type RebuildPairs = Record<string, string | null>;

/** `making.rebuild_pairs`, read defensively: anything that is not a string or null is dropped. */
export function rebuildPairsOf(making: unknown): RebuildPairs {
  const raw = making && typeof making === "object" ? (making as Record<string, unknown>).rebuild_pairs : null;
  const out: RebuildPairs = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [node, source] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof source === "string" || source === null) out[node] = source as string | null;
  }
  return out;
}

/** `making` with one decision set (or cleared, with `undefined`), every other key kept as it is. */
export function withRebuildPair(making: unknown, draftNodeId: string, decision: string | null | undefined): Record<string, unknown> {
  const base = making && typeof making === "object" && !Array.isArray(making) ? { ...(making as Record<string, unknown>) } : {};
  const pairs = rebuildPairsOf(base);
  if (decision === undefined) delete pairs[draftNodeId];
  else pairs[draftNodeId] = decision;
  if (Object.keys(pairs).length === 0) delete base.rebuild_pairs;
  else base.rebuild_pairs = pairs;
  return base;
}
