/* CN-00 Part 2: the one read of `piece_relations`, by build.

   The view comes from supabase/migrations/20270102120000_cn00_relations_reads_watches.sql (written, not applied). Until it is applied
   the read finds no view (Postgres 42P01, PostgREST PGRST205 or PGRST200, by code) and answers no links, and remembers that, the way
   `follows.ts` learns about `post_follows`. A missing view is never a failure of the page. */

import { db } from "@/lib/social/types";

import type { RelationRow } from "./relations";

/** The most links one build's read returns. */
export const RELATIONS_LIMIT = 500;

const COLUMNS = "kind, from_address, to_address, at, by, from_build_id, to_build_id";

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);
const isMissing = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_CODES.has(code);
};

/** null: not known yet. */
let viewLive: boolean | null = null;

/** Whether the view is known to be there (true), known to be missing (false), or not known yet (null). */
export const relationsLive = (): boolean | null => viewLive;

/** For tests: forget what was learned. */
export const forgetRelationsView = (): void => {
  viewLive = null;
};

export class RelationsError extends Error {
  constructor(public readonly cause: unknown) {
    super(`listRelations: ${(cause as { message?: string } | null)?.message ?? "the read failed"}`);
    this.name = "RelationsError";
  }
}

/** Every link with an end in this build (the build, or any piece of it), newest first. One request. */
export async function listRelations(buildId: string): Promise<RelationRow[]> {
  if (!buildId || viewLive === false) return [];
  const response = await db
    .from("piece_relations")
    .select(COLUMNS)
    .or(`from_build_id.eq.${buildId},to_build_id.eq.${buildId}`)
    .order("at", { ascending: false, nullsFirst: false })
    .limit(RELATIONS_LIMIT);
  if (response.error) {
    if (isMissing(response.error)) {
      viewLive = false;
      return [];
    }
    throw new RelationsError(response.error);
  }
  viewLive = true;
  return (response.data ?? []) as unknown as RelationRow[];
}
