/* CN-09 H23: "Changed since you added it": a step copied into a draft whose source was edited after the copy was made.

   The copy names its source in `source_ref` (`node_id`, `build_id`; fromLibrary.ts, addSteps). It is compared by time: the source
   step's version (`build_nodes.updated_at`, SV-19) against when the copy was made, because the copy's own words are the builder's to
   change. A rebuild's steps are not told here: their source is the build it was rebuilt from, and CN-02 tells them. */

import { pieceAddress } from "@/lib/build/addresses";
import { db, socialError } from "@/lib/social/types";

export interface CopyRef {
  /** The copy, in the draft. */
  id: string;
  sourceId: string;
  buildId: string;
  /** When the copy was made, ISO. */
  addedAt: string;
}

export interface CopyChange {
  /** The source step's name, for "See <name> now". */
  name: string;
  to: string | null;
}

interface CopyNode {
  id: string;
  created_at?: string | null;
  source_ref?: unknown;
  children?: readonly CopyNode[];
}

/** PURE: the steps of a draft that were copied from another build, however deep. `parentBuildId`: the build it is a rebuild of. */
export function copiesIn(tree: readonly CopyNode[], buildId: string | null, parentBuildId: string | null): CopyRef[] {
  return tree.flatMap((node): CopyRef[] => {
    const ref = (node.source_ref && typeof node.source_ref === "object" ? node.source_ref : {}) as { node_id?: unknown; build_id?: unknown };
    const from = typeof ref.node_id === "string" && typeof ref.build_id === "string" && node.created_at && ref.build_id !== buildId && ref.build_id !== parentBuildId;
    return [...(from ? [{ id: node.id, sourceId: ref.node_id as string, buildId: ref.build_id as string, addedAt: node.created_at as string }] : []), ...copiesIn(node.children ?? [], buildId, parentBuildId)];
  });
}

export interface SourceRow {
  id: string;
  title: string | null;
  updated_at: string | null;
}

/** PURE: the copies whose source was edited after they were made. A source that cannot be read says nothing. */
export function copyChangesOf(copies: readonly CopyRef[], sources: readonly SourceRow[], slugs: ReadonlyMap<string, string>): Map<string, CopyChange> {
  const byId = new Map(sources.map((row) => [row.id, row]));
  return new Map(
    copies.flatMap((copy): [string, CopyChange][] => {
      const source = byId.get(copy.sourceId);
      if (!source?.updated_at || !(Date.parse(source.updated_at) > Date.parse(copy.addedAt))) return [];
      return [[copy.id, { name: source.title?.trim() || "the step", to: pieceAddress(slugs.get(copy.buildId), { kind: "node", id: copy.sourceId }) }]];
    }),
  );
}

/** The most copies asked about in one draft. */
const COPIES_MAX = 200;

/** The draft's changed copies, in two reads together. Before SV-19 there is no version, so none. */
export async function readCopyChanges(copies: readonly CopyRef[]): Promise<Map<string, CopyChange>> {
  const asked = copies.slice(0, COPIES_MAX);
  if (asked.length === 0) return new Map();
  const ids = [...new Set(asked.map((copy) => copy.sourceId))];
  const builds = [...new Set(asked.map((copy) => copy.buildId))];
  const [sources, rows] = await Promise.all([
    db.from("build_nodes").select("id, title, updated_at").in("id", ids).limit(ids.length),
    db.from("builds").select("id, slug").in("id", builds).in("status", ["published", "gallery"]).limit(builds.length),
  ]);
  if (sources.error) {
    if ((sources.error as { code?: string }).code === "42703") return new Map();
    throw socialError("readCopyChanges", sources);
  }
  if (rows.error) throw socialError("readCopyChanges", rows);
  return copyChangesOf(asked, (sources.data ?? []) as SourceRow[], new Map(((rows.data ?? []) as { id: string; slug: string }[]).map((row) => [row.id, row.slug])));
}
