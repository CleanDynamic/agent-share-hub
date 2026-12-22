/* CN-08 H32: search finds a step by its title, and by the name of a file it makes or uses.

   Two requests. The first asks `build_nodes` for the pieces whose title or file name matches, in posted builds only. The second reads
   those builds' nodes, because a step's number and which steps take a file in are worked out from the whole build and never stored.

   THE QUERY NEVER LEAVES IN AN ERROR (neoscale-error-monitoring, Privacy): a failure names the read and the database's code only. */

import { pieceAddress } from "@/lib/build/addresses";
import { withReviewFilter } from "@/lib/build/gallery";
import { buildSteps, CODE_TYPE, FILE_TYPE, madeFilesOf, nameWordsOf, stepLabel, type Step } from "@/lib/build/graph";
import { NODE_COLUMNS, nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";
import { db } from "@/lib/openbuilds/types";
import { isMissingColumn } from "@/lib/classify/storage";

/** The matching pieces the first read answers, the builds whose steps are read, and the steps a search shows. */
const PIECE_ROWS = 60;
const SEARCH_BUILDS = 6;
export const STEP_HITS = 20;
/** The most rows one answer carries. A build cut off by it is left out: its numbers could not be trusted. */
const NODE_ROWS = 1000;

export interface StepBuild {
  id: string;
  slug: string;
  title: string;
}

export interface StepHit {
  id: string;
  title: string;
  /** "Step 4 · Ticket router". */
  line: string;
  href: string;
}

const failed = (read: string, error: unknown): Error => {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code ?? "") : "";
  const cut = new Error(`${read}: ${code ? `code ${code}` : "no error code"}`);
  // The review columns' fallback reads the code; the database's own words, which could quote the search, go no further.
  return isMissingColumn(error) ? Object.assign(cut, { code }) : cut;
};

/** A name as a LIKE: `_` stays (it matches itself, and file names are full of it); what would end or widen the filter goes. */
const namePattern = (query: string): string => `%${query.replace(/[%*,()"\\]/g, "_")}%`;

const textOf = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const payloadOf = (node: Pick<BuildNode, "payload">): Record<string, unknown> => (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {});

/** A file's or a piece of code's name; null for anything else. */
function fileNameOf(node: Pick<BuildNode, "type" | "title" | "payload">): string | null {
  if (node.type === FILE_TYPE) return textOf(payloadOf(node).title) || textOf(node.title) || null;
  if (node.type === CODE_TYPE) return textOf(payloadOf(node).filename) || null;
  return null;
}

const hitOf = (build: StepBuild, step: Step): StepHit => ({ id: step.id, title: nameWordsOf(step), line: `${stepLabel(step.number)} · ${build.title}`, href: pieceAddress(build.slug, { kind: "node", id: step.id }) ?? "" });

/** A build's steps in order, as rows. */
export function stepRowsOf(build: StepBuild, nodes: readonly BuildNode[]): StepHit[] {
  return buildSteps(nestNodes(nodes.map((node) => ({ ...node })))).map((step) => hitOf(build, step));
}

/** PURE: the steps of one build a search finds: named so, or making or using a file named so. A file's own tile inside a step gives way to that step. */
export function matchSteps(build: StepBuild, nodes: readonly BuildNode[], query: string): { named: StepHit[]; byFile: StepHit[] } {
  const words = query.toLowerCase();
  const files = new Set(nodes.filter((node) => fileNameOf(node)?.toLowerCase().includes(words)).map((node) => node.id));
  const makers = new Set([...madeFilesOf(nodes)].filter(([file]) => files.has(file)).map(([, step]) => step));
  const named: StepHit[] = [];
  const byFile: StepHit[] = [];
  const visit = (step: Step, inside: boolean) => {
    const inner = [...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])];
    if (!(inside && files.has(step.id))) {
      if (nameWordsOf(step).toLowerCase().includes(words)) named.push(hitOf(build, step));
      else if (makers.has(step.id) || files.has(step.id) || step.uses.some((use) => files.has(use.node_id)) || (step.attachments ?? []).some((file) => files.has(file.id)) || inner.some((tile) => files.has(tile.id))) byFile.push(hitOf(build, step));
    }
    for (const tile of inner) visit(tile, true);
  };
  for (const step of buildSteps(nestNodes(nodes.map((node) => ({ ...node }))))) visit(step, false);
  return { named, byFile };
}

/** The placed nodes of some builds, by build, in one request. A build the answer cut off is not in it. */
export async function readBuildNodes(buildIds: readonly string[]): Promise<Map<string, BuildNode[]>> {
  const out = new Map<string, BuildNode[]>();
  if (buildIds.length === 0) return out;
  const { data, error } = await db.from("build_nodes").select(NODE_COLUMNS).in("build_id", [...buildIds]).not("position", "is", null).order("build_id", { ascending: true }).limit(NODE_ROWS);
  if (error) throw failed("readBuildNodes", error);
  const rows = (data ?? []) as unknown as BuildNode[];
  for (const row of rows) out.set(row.build_id, [...(out.get(row.build_id) ?? []), row]);
  if (rows.length === NODE_ROWS) out.delete(rows[rows.length - 1].build_id);
  return out;
}

interface PieceRow {
  build_id: string;
  build: { id: string; slug: string | null; title: string | null } | null;
}

/** The steps matching a tidied query (`normaliseQuery`), the ones named so first. */
export async function searchSteps(query: string): Promise<{ rows: StepHit[]; total: number }> {
  const pattern = namePattern(query);
  const pieces = await withReviewFilter(async (reviews) => {
    let read = db
      .from("build_nodes")
      .select("build_id, build:builds!build_nodes_build_id_fkey!inner(id, slug, title)")
      .in("build.status", ["published", "gallery"])
      .not("position", "is", null)
      .or(`title.ilike.${pattern},payload->>title.ilike.${pattern},payload->>filename.ilike.${pattern}`);
    if (reviews) read = read.eq("build.in_review", false).eq("build.rebuild_light", false);
    const { data, error } = await read.order("created_at", { ascending: false }).limit(PIECE_ROWS);
    if (error) throw failed("searchSteps", error);
    return (data ?? []) as unknown as PieceRow[];
  });
  const builds = new Map<string, StepBuild>();
  for (const { build } of pieces) {
    if (builds.size === SEARCH_BUILDS) break;
    if (build?.slug) builds.set(build.id, { id: build.id, slug: build.slug, title: build.title ?? "" });
  }
  const nodes = await readBuildNodes([...builds.keys()]);
  const found = [...builds.values()].map((build) => matchSteps(build, nodes.get(build.id) ?? [], query));
  const rows = [...found.flatMap((one) => one.named), ...found.flatMap((one) => one.byFile)];
  return { rows: rows.slice(0, STEP_HITS), total: rows.length };
}
