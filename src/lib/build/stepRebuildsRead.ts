/* CN-03 H26: the reads one step across its rebuilds needs. Two requests for all of the build's rebuilds together: their placed steps,
   and their `making` (the builder's own pairing decisions). Never a whole record per rebuild. */

import { supabase } from "@/integrations/supabase/client";

import { NODE_COLUMNS, nestNodes } from "./nodes";
import type { RebuildSummary } from "./rebuild";
import type { RebuildOfBuild } from "./stepRebuilds";
import { buildLayerError, type BuildNode } from "./types";

/** The most steps one read returns: the build page lists at most 20 rebuilds. */
export const REBUILD_STEPS_LIMIT = 4000;

/** The rebuilds the page listed, each with its placed tree and its making. A rebuild whose steps could not be read has none. */
export async function readRebuildsOfBuild(rebuilds: readonly RebuildSummary[]): Promise<RebuildOfBuild[]> {
  const ids = [...new Set(rebuilds.map((rebuild) => rebuild.id))];
  if (ids.length === 0) return [];
  const [nodes, makings] = await Promise.all([
    supabase.from("build_nodes").select(NODE_COLUMNS).in("build_id", ids).not("position", "is", null).order("position", { ascending: true }).limit(REBUILD_STEPS_LIMIT),
    supabase.from("builds").select("id, making").in("id", ids).limit(ids.length),
  ]);
  if (nodes.error) throw buildLayerError("readRebuildsOfBuild", nodes.error);
  if (makings.error) throw buildLayerError("readRebuildsOfBuild", makings.error);
  const byBuild = new Map<string, BuildNode[]>();
  for (const row of (nodes.data ?? []) as unknown as BuildNode[]) byBuild.set(row.build_id, [...(byBuild.get(row.build_id) ?? []), row]);
  const making = new Map(((makings.data ?? []) as { id: string; making: unknown }[]).map((row) => [row.id, row.making]));
  return rebuilds.map((rebuild) => ({
    id: rebuild.id,
    slug: rebuild.slug,
    title: rebuild.title,
    handle: rebuild.creator?.username ?? null,
    at: rebuild.created_at,
    note: rebuild.rebuild_note,
    tree: nestNodes(byBuild.get(rebuild.id) ?? []),
    making: making.get(rebuild.id) ?? null,
  }));
}
