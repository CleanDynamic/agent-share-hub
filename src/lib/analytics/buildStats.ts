// A maker's own numbers, per published build (RC-P23; CS-14: no reproduction figures).
//
// ONE REQUEST: the maker's published builds (at most 50, newest first), with their
// counts on the row. Nothing here reads a legacy post.
//
// WHY THE CLIENT IS UNTYPED HERE: like_count, comment_count and save_count are
// newer than the generated types in src/integrations/supabase/types.ts; every row is
// described below as the migrations declare it.
//
// ERRORS CARRY IDENTIFIERS ONLY ⟦neoscale-error-monitoring › Privacy⟧: the
// operation, the maker's id, the code and the status.

import { timeoutCause } from "@/lib/query/readLimit";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** The client without the generated schema; rows are typed on the way out. */
const db = supabase as unknown as SupabaseClient;

/** The most builds the table holds. */
export const BUILD_STATS_LIMIT = 50;

const BUILD_STATS_COLUMNS =
  "id, slug, title, published_at, rebuild_count, like_count, comment_count, save_count, still_open_topics:still_open_topic_count";

/** One published build, with everything the analytics page says about it. */
export interface BuildStatRow {
  id: string;
  slug: string;
  title: string;
  published_at: string | null;
  rebuild_count: number;
  like_count: number;
  comment_count: number;
  save_count: number;
  /** Topics still open on this build (UX-08: still_open_topic_count). */
  still_open: number;
}

export interface MyBuildStats {
  builds: BuildStatRow[];
}

interface BuildRow {
  id: string;
  slug: string;
  title: string;
  published_at: string | null;
  rebuild_count: number | null;
  like_count: number | null;
  comment_count: number | null;
  save_count: number | null;
  still_open_topics: number | null;
}

/** The failure of getMyBuildStats: identifiers, a code and a status. */
export class BuildStatsError extends Error {
  readonly operation: string;
  readonly userId: string | null;
  /** The Postgres or PostgREST code, e.g. "42501"; read by isPermissionError. */
  readonly code: string | null;
  /** The HTTP status; read by isPermissionError. */
  readonly status: number | null;

  constructor(operation: string, userId: string | null, code: string | null = null, status: number | null = null) {
    super(`${operation} failed${userId ? ` (user ${userId})` : ""}`);
    this.name = "BuildStatsError";
    this.operation = operation;
    this.userId = userId;
    this.code = code;
    this.status = status;
  }
}

function failure(operation: string, userId: string, response: { error: unknown; status?: number }) {
  const { code } = (response.error ?? {}) as { code?: unknown };
  // A read the time limit cut keeps a clean marker as its cause, so it is still known as one (lib/query/readLimit.ts).
  return Object.assign(
    new BuildStatsError(operation, userId, typeof code === "string" && code ? code : null, typeof response.status === "number" && response.status > 0 ? response.status : null),
    timeoutCause(response.error),
  );
}

/** A count as a whole number; zero for null or anything that is not one. */
function count(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * The signed-in maker's published builds with their numbers. One request.
 */
export async function getMyBuildStats(): Promise<MyBuildStats> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user?.id ?? null;
  // STATES.md row 21: nobody signed in is a refusal, never an empty table.
  if (!userId) throw new BuildStatsError("getMyBuildStats", null, null, 401);

  const builds = await db
    .from("builds")
    .select(BUILD_STATS_COLUMNS)
    .eq("creator_id", userId)
    .in("status", ["published", "gallery"])
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(BUILD_STATS_LIMIT);

  if (builds.error) throw failure("getMyBuildStats (builds)", userId, builds);

  return {
    builds: ((builds.data ?? []) as BuildRow[]).map((row) => {
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        published_at: row.published_at ?? null,
        rebuild_count: count(row.rebuild_count),
        like_count: count(row.like_count),
        comment_count: count(row.comment_count),
        save_count: count(row.save_count),
        still_open: count(row.still_open_topics),
      };
    }),
  };
}
