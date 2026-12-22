/* CN-12: what is left of a step that is no longer in the build: a copy of it that is still posted, the rebuilds and builds that hold
   one, and the step nearest to where it was.

   THE COPY is one someone else's posted build holds: a step put in a build carries `source_ref.node_id` (SV-18), and a rebuild's
   builder may have paired theirs with it (`making.rebuild_pairs`). Nothing the builder took out is kept anywhere for this: if no
   posted build has a copy, there is no copy to show.
   THE NEAREST is `removed_steps` (20270111120000_cn12), which keeps two ids and no words. Until that is applied there is none. */

import { supabase } from "@/integrations/supabase/client";
import type { PieceSnapshot } from "@/lib/social/work";

import { NODE_COLUMNS } from "./nodes";
import { rebuildPairsOf } from "./rebuildStored";
import type { RebuildOfBuild } from "./stepRebuilds";
import type { BuildNode, NodeTree } from "./types";
import { snapshotOfNode } from "./useThis";

export interface StepCopy {
  slug: string;
  title: string;
  nodeId: string;
  snapshot: PieceSnapshot;
}

export interface GoneStep {
  /** The step's place now: the id of the nearest step still in the build. */
  nearest: string | null;
  copies: StepCopy[];
}

/** The most copies read, and the most removals followed to a step still there. */
const COPIES = 6;
const HOPS = 10;

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

/** The rebuilds whose builder paired one of their steps with this one, from what the page has read of them. */
export function pairedCopies(nodeId: string, rebuilds: readonly RebuildOfBuild[]): StepCopy[] {
  return rebuilds.flatMap((rebuild) => {
    const pairs = rebuildPairsOf(rebuild.making);
    const node = flat(rebuild.tree).find((one) => pairs[one.id] === nodeId);
    return node ? [{ slug: rebuild.slug, title: rebuild.title, nodeId: node.id, snapshot: snapshotOfNode(node) }] : [];
  });
}

/** One of each build, the page's own first. */
export const copiesOf = (...lists: readonly (readonly StepCopy[])[]): StepCopy[] => [...new Map(lists.flat().reverse().map((copy) => [copy.slug, copy])).values()].reverse();

type Loose = { from: (table: string) => { select: (columns: string) => { eq: (column: string, value: string) => { limit: (n: number) => PromiseLike<{ data: unknown; error: unknown }> } } } };

/** Follow the removals from the step to one that is still here. */
export function nearestOf(nodeId: string, removed: readonly { node_id: string; nearest_id: string | null }[], here: ReadonlySet<string>): string | null {
  const next = new Map(removed.map((row) => [row.node_id, row.nearest_id]));
  let at: string | null | undefined = next.get(nodeId);
  for (let hop = 0; at && hop < HOPS; hop += 1) {
    if (here.has(at)) return at;
    at = next.get(at);
  }
  return null;
}

export async function readGoneStep(buildId: string, nodeId: string, here: ReadonlySet<string>): Promise<GoneStep> {
  const [held, removed] = await Promise.all([
    supabase.from("build_nodes").select(NODE_COLUMNS).eq("source_ref->>node_id", nodeId).not("position", "is", null).limit(COPIES),
    (supabase as unknown as Loose).from("removed_steps").select("node_id, nearest_id").eq("build_id", buildId).limit(500),
  ]);
  // Either read may be refused (the table is not there yet): what is known is said, and the rest is left out.
  const nearest = removed.error ? null : nearestOf(nodeId, (removed.data ?? []) as { node_id: string; nearest_id: string | null }[], here);
  const nodes = ((held.data ?? []) as unknown as BuildNode[]).filter((node) => node.build_id !== buildId);
  if (nodes.length === 0) return { nearest, copies: [] };
  const builds = await supabase.from("builds").select("id, slug, title").in("id", [...new Set(nodes.map((node) => node.build_id))]).in("status", ["published", "gallery"]).limit(COPIES);
  const byId = new Map(((builds.data ?? []) as { id: string; slug: string; title: string | null }[]).map((build) => [build.id, build]));
  return {
    nearest,
    copies: nodes.flatMap((node) => {
      const build = byId.get(node.build_id);
      return build ? [{ slug: build.slug, title: build.title?.trim() || "Untitled build", nodeId: node.id, snapshot: snapshotOfNode(node) }] : [];
    }),
  };
}
