import { buildSteps, KIND_NAME, nameWordsOf, type Step } from "@/lib/build/graph";
import { groupPlaces, placeNameOf, shownNumberOf, stepGroups } from "@/lib/build/stepGroups";
import { NODE_COLUMNS, nestNodes } from "@/lib/build/nodes";
import { pieceLabel, sessionNumbersOf } from "@/lib/build/placement";
import type { Making } from "@/lib/build/making";
import type { BuildNode } from "@/lib/build/types";
import { supabase } from "@/integrations/supabase/client";
import type { NotificationRow } from "./types";

/* ── CS-11: the step a notification names ──────────────────────────────────

   A notification stores the node's id (metadata.node_id), never "Step 4": the SW series renumbers steps when it
   groups them. The number is worked out here, when the row is shown, from the build as it is now. */

/** The kinds that name a step, and which build the step is in: the row's own build, or the source build for a used step. */
export function stepRefOf(row: Pick<NotificationRow, "notification_type" | "metadata">): { buildId: string; nodeId: string } | null {
  const nodeId = row.metadata?.node_id;
  if (typeof nodeId !== "string" || !nodeId) return null;
  const buildId =
    row.notification_type === "piece_used"
      ? row.metadata?.source_build_id
      : row.metadata?.build_id;
  if (typeof buildId !== "string" || !buildId) return null;
  if (!["suggestion", "suggestion_used", "piece_used"].includes(row.notification_type)) return null;
  return { buildId, nodeId };
}

/** A node's step number in a build as it is now ("4", or "4.2" for a tile inside Step 4, SW-02), or null when it is in no step. Pure. */
export function stepNumberOf(rows: readonly BuildNode[], nodeId: string): string | null {
  const placed = rows.filter((row) => row.position !== null);
  const place = groupPlaces(stepGroups(nestNodes(placed.map((row) => ({ ...row }))))).get(nodeId);
  return place ? shownNumberOf(place) : null;
}

/**
 * SW-05 (README Decision 17): what a notification calls the node: its number and name ("4 · Build the homepage", "4.2 · Code · Step 4";
 * LC-08, R3), or, for a piece without one, its name and where it sits ("Ticket router · Made in Session 2", "CLAUDE.md · Session 2 setup"). Null when the node is not in the build. Pure.
 */
export function stepNameOf(rows: readonly BuildNode[], nodeId: string, making: unknown = null): string | null {
  const number = stepNumberOf(rows, nodeId);
  const tree = nestNodes(rows.filter((row) => row.position !== null).map((row) => ({ ...row })));
  if (number) {
    // LC-08 (R3): the step by its whole name, "4 · Build the homepage", as the List and its windows name it; `stepPhrase` adds "Step".
    const step = findStep(buildSteps(tree), nodeId);
    // TR-03: a piece inside a step by where it is, "4.2 · Code · Step 4", as every place that quotes one says it.
    if (step && number.includes(".")) return placeNameOf(number, KIND_NAME[step.kind]);
    return step ? `${number} · ${nameWordsOf(step)}` : number;
  }
  return pieceLabel(tree, nodeId, sessionNumbersOf(tree, making as Making | null));
}

/** A step anywhere in the List: a step, a tile inside it or sent with it. */
function findStep(steps: readonly Step[], id: string): Step | null {
  for (const step of steps) {
    if (step.id === id) return step;
    const inside = findStep([...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])], id);
    if (inside) return inside;
  }
  return null;
}

/** Every step a page of notifications names, in one request: "<build id>:<node id>" to its number, or its name (SW-05). */
export async function resolveNotificationSteps(rows: readonly NotificationRow[]): Promise<Map<string, string>> {
  const refs = rows.map((row) => stepRefOf(row)).filter((ref): ref is { buildId: string; nodeId: string } => ref !== null);
  const out = new Map<string, string>();
  if (refs.length === 0) return out;
  const builds = [...new Set(refs.map((ref) => ref.buildId))];
  const [{ data, error }, makings] = await Promise.all([
    supabase.from("build_nodes").select(NODE_COLUMNS).in("build_id", builds).limit(5000),
    supabase.from("builds").select("id, making").in("id", builds).limit(builds.length),
  ]);
  if (error) return out;
  // SW-05: the sessions' numbers, for a piece named by where it sits; without them it is named by its title alone.
  const makingOf = new Map(((makings.data ?? []) as { id: string; making: unknown }[]).map((row) => [row.id, row.making]));
  const byBuild = new Map<string, BuildNode[]>();
  for (const node of (data ?? []) as unknown as BuildNode[]) {
    byBuild.set(node.build_id, [...(byBuild.get(node.build_id) ?? []), node]);
  }
  for (const ref of refs) {
    const number = stepNameOf(byBuild.get(ref.buildId) ?? [], ref.nodeId, makingOf.get(ref.buildId) ?? null);
    if (number) out.set(`${ref.buildId}:${ref.nodeId}`, number);
  }
  return out;
}
