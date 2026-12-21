/* CN-03 H26: one step across the rebuilds that changed it, in date order. Pure: no reads.

   A rebuild is an independent copy that knows where it came from (CN Decision 2). The pairing is `changeSet`'s (`matchNodes` with the
   rebuild's own decisions, `rebuildPairsOf`), read from the source's side: each change the rebuild made to a step of this build is that
   step's, by `source_node_id`. A rebuild that left the step as it was says nothing about it.

   The reads (`stepRebuildsRead.ts`) give each rebuild's placed tree and its `making`, not a whole record: `changeSet` reads only the
   trees, the making and the header's few words, so a record is made of what was read. */

import { markChanges, type MarkedWord, type PieceSnapshot } from "@/lib/social/work";
import { modelLabel } from "@/lib/models/registry";
import { noteWords } from "@/pages/site/rebuild/rebuildModel";

import { creditDay } from "./credit";
import { changeSet, type NodeChange } from "./rebuild";
import type { Build, BuildRecord, NodeTree } from "./types";
import { snapshotOfNode } from "./useThis";

/** A published rebuild of the build, as the page lists it, with what the read gave of it. */
export interface RebuildOfBuild {
  id: string;
  slug: string;
  title: string;
  /** The rebuild's builder's handle, without the @; null when their profile could not be read. */
  handle: string | null;
  /** When it was rebuilt (`builds.created_at`). */
  at: string;
  note: string | null;
  /** Its placed tree. */
  tree: NodeTree[];
  /** Its `making`, for the builder's own pairing decisions. */
  making: unknown;
}

/** One rebuild's copy of one step of this build. */
export interface StepRebuild {
  buildId: string;
  slug: string;
  title: string;
  handle: string | null;
  at: string;
  /** The rebuild's own step, and its number there. */
  nodeId: string;
  number: string | null;
  /** The step as the rebuild has it, and its words marked against this build's. */
  snapshot: PieceSnapshot;
  marked: MarkedWord[];
  /** What it changed, in a few words: "Opus 5.5", the note's first words, or the fields' names. */
  change: string;
}

export const STEP_REBUILDS_COPY = {
  /** The count row's part, and the window's heading. */
  rebuilds: (n: number) => `${n} ${n === 1 ? "rebuild" : "rebuilds"}`,
  /** Its hover title (H7: the definition goes in the title). */
  rebuildsTitle: "The rebuilds that changed this step",
  /** A column's eyebrow. */
  column: (handle: string | null, at: string) => [handle ? `@${handle}` : null, creditDay(at)].filter(Boolean).join(" · "),
  /** After three columns. */
  more: (n: number) => `${n} more`,
  /** The window's line. */
  line: (handle: string | null, change: string) => [handle ? `@${handle}` : null, change].filter(Boolean).join(" · "),
  /** The panel's accessible name. */
  panel: (place: string) => `${place} in each rebuild`,
} as const;

/** How many columns show before "<n> more". */
export const REBUILD_COLUMNS = 3;

const ms = (iso: string): number => {
  const at = Date.parse(iso);
  return Number.isFinite(at) ? at : 0;
};

/** The few words a change is said in. */
export function changeWords(change: Pick<NodeChange, "fields">, note: string | null | undefined): string {
  const keys = change.fields.map((field) => field.key);
  if (keys.length === 1 && keys[0] === "model") {
    const after = change.fields[0].after;
    if (after) return modelLabel(after);
  }
  const fromNote = noteWords(note);
  if (fromNote) return fromNote;
  const labels = [...new Set(change.fields.map((field) => field.label))];
  return labels.slice(0, 2).join(", ");
}

/** The record `changeSet` reads, from what the read gave of a rebuild. */
function recordOf(source: BuildRecord, rebuild: RebuildOfBuild): BuildRecord {
  const build = { id: rebuild.id, slug: rebuild.slug, title: rebuild.title, making: rebuild.making, outcome: null, hero_node_id: null, cover_media_id: null, forked_from_event_id: null } as unknown as Build;
  return { build, tree: rebuild.tree, tray: [], events: [], nodeTypes: source.nodeTypes };
}

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

/**
 * Every step of `source` that a rebuild changed, by the source's node id, each with the rebuilds that changed it, oldest first. A step
 * no rebuild changed is absent.
 */
export function stepRebuildsOf(source: BuildRecord, rebuilds: readonly RebuildOfBuild[]): Map<string, StepRebuild[]> {
  const sourceNodes = new Map(flat(source.tree).map((node) => [node.id, node]));
  const out = new Map<string, StepRebuild[]>();
  for (const rebuild of rebuilds) {
    if (rebuild.tree.length === 0) continue;
    const changes = changeSet(source, recordOf(source, rebuild));
    const theirs = new Map(flat(rebuild.tree).map((node) => [node.id, node]));
    for (const change of changes.changed) {
      const mine = sourceNodes.get(change.source_node_id);
      const node = theirs.get(change.node_id);
      if (!mine || !node) continue;
      const snapshot = snapshotOfNode(node);
      const row: StepRebuild = {
        buildId: rebuild.id,
        slug: rebuild.slug,
        title: rebuild.title,
        handle: rebuild.handle,
        at: rebuild.at,
        nodeId: node.id,
        number: changes.places?.draft[node.id] ?? null,
        snapshot,
        marked: markChanges(snapshotOfNode(mine).payload.text ?? "", snapshot.payload.text ?? ""),
        change: changeWords(change, rebuild.note),
      };
      out.set(change.source_node_id, [...(out.get(change.source_node_id) ?? []), row]);
    }
  }
  for (const [id, rows] of out) out.set(id, [...rows].sort((a, b) => ms(a.at) - ms(b.at)));
  return out;
}
