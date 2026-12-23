// SV-23: the stored counts of a build, worked out away from the composer. `refreshMakingStats` calls it after every change a
// session makes to a build (an offer accepted on OpenBuilds, a session added from Drafts or the upload page), and the admin
// backfill calls it for builds nobody has saved since the counts existed. It counts with the composer's own functions
// (`buildSteps`, `sessionGroups`, `shownGroups`, the stored parts, the session order the table or `making` holds), so the
// number written is the number the composer shows. Loaded on demand, as patternsWrite is, so making.ts and graph.ts never
// import each other at start-up.
//
// THE COLUMNS MAY NOT EXIST YET (the SV-23 migration is applied later): the first write that finds one missing is remembered
// and no more are tried this session. It is never a failure of the change that called it.

import { supabase } from "@/integrations/supabase/client";
import { updateBuild } from "./builds";
import { getSessionOrder } from "./sessionLayout";
import { listBuildSessionRows } from "./buildSessions";
import { storedCountsOf, type StoredBuildCounts } from "./buildCounts";
import { buildSteps, sessionGroups } from "./graph";
import { modelsRunOn } from "./effectiveSettings";
import { excludedModelsOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "./making";
import { getNodeTree } from "./nodes";
import { orderByWorkstream } from "./workstreams";
import { isMissingColumn } from "@/lib/classify/storage";
import { buildLayerError, type BuildPatch } from "./types";

let columnsMissing = false;

/** The steps and sessions of a build, as the composer works them out. */
async function stepsAndGroupsOf(buildId: string, making: unknown) {
  const [tree, rows] = await Promise.all([getNodeTree(buildId), listBuildSessionRows(buildId)]);
  const steps = buildSteps(tree);
  const record = (making && typeof making === "object" && !Array.isArray(making) ? making : {}) as Making;
  const sessions = Array.isArray(record.sessions) ? record.sessions : [];
  const tools = record.session_tools && typeof record.session_tools === "object" ? (record.session_tools as Record<string, string>) : {};
  const parts = storedWorkstreamsOf(record);
  const meta = sessionsMetaOf(record);
  // The order the composer numbers by: the table's rows (else `making.session_order`), the parts in their order.
  const order = orderByWorkstream(getSessionOrder(record, rows), meta, parts);
  const excluded = excludedModelsOf(record);
  return { steps, groups: sessionGroups(steps, sessions, tools, meta, order, parts), parts, excluded };
}

/** The counts of a build, from its placed tiles, its sessions' order and its making. */
export async function storedCountsOfBuild(buildId: string, making: unknown): Promise<StoredBuildCounts> {
  const { steps, groups, parts } = await stepsAndGroupsOf(buildId, making);
  return storedCountsOf(steps, groups, parts);
}

/** Write the counts of a build. Resolves true once written; false when the columns are not live yet or the write failed. */
export async function refreshStoredCounts(buildId: string, making: unknown): Promise<boolean> {
  if (columnsMissing) return false;
  try {
    // SW-01 P5: models_used rides in the same write, every model a step ran on (overrides included), so it is never one more write
    // racing the composer's saves, and the imports-only list refreshMakingStats wrote just before is put right.
    const { steps, groups, parts, excluded } = await stepsAndGroupsOf(buildId, making);
    const patch = { ...storedCountsOf(steps, groups, parts), models_used: modelsRunOn({ steps, groups }, excluded) };
    await updateBuild(buildId, patch as unknown as BuildPatch);
    return true;
  } catch (error) {
    if (isMissingColumn(error)) columnsMissing = true;
    // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
    else console.warn("[refreshStoredCounts] counts not written", { buildId });
    return false;
  }
}

/** For tests: forget that the columns were missing. */
export const resetStoredCountsColumns = (): void => {
  columnsMissing = false;
};

/**
 * TR-02: the stored step count of each build named, for a list that holds no trees (the Rebuilds tab). A build nobody has counted is
 * left out, and before the columns are live every one is.
 */
export async function readStepCounts(ids: readonly string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.from("builds").select("id, step_count").in("id", [...ids]).limit(ids.length);
  if (error) {
    if (isMissingColumn(error)) return new Map();
    throw buildLayerError("readStepCounts", error);
  }
  return new Map(((data ?? []) as unknown as { id: string; step_count: number | null }[]).flatMap((row): [string, number][] => (typeof row.step_count === "number" ? [[row.id, row.step_count]] : [])));
}
