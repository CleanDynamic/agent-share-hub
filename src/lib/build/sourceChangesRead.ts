/* CN-02 H22: the reads a source's change needs. Each works before SV-19's version column is applied: the step then reads with no
   version, and nothing is said (`sourceChangesOf` needs a version newer than the fork). */

import { readStamps } from "@/lib/library/sourceVersions";
import { db, socialError } from "@/lib/social/types";

import type { NodeTree } from "./types";
import type { Stamps } from "./sourceChanges";

/** A build's step versions, by node id: `build_nodes.updated_at`. One request. */
export async function readStepVersions(buildId: string): Promise<Stamps> {
  const { rows } = await readStamps([buildId]);
  return new Map(rows.map((row) => [row.id, row.updated_at]));
}

/** The source's step as it is now, with its version; null when it cannot be read (it is gone, or no longer published). */
export async function readSourceStep(nodeId: string): Promise<(Pick<NodeTree, "id" | "build_id" | "type" | "title" | "payload"> & { version: string | null }) | null> {
  const ask = (columns: string) => db.from("build_nodes").select(columns).eq("id", nodeId).limit(1).maybeSingle();
  let response = await ask("id, build_id, type, title, payload, updated_at");
  if (response.error && (response.error.code === "42703" || /updated_at/.test(response.error.message ?? ""))) response = await ask("id, build_id, type, title, payload");
  if (response.error) throw socialError("readSourceStep", response);
  const row = response.data as unknown as (Pick<NodeTree, "id" | "build_id" | "type" | "title" | "payload"> & { updated_at?: string | null }) | null;
  return row ? { id: row.id, build_id: row.build_id, type: row.type, title: row.title, payload: row.payload, version: row.updated_at ?? null } : null;
}
