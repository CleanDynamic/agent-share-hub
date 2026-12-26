/* CN-10: where a person's work went. H18: the suggestions of theirs a builder used, each with its step and build. H31: their most
   reused step. Nothing is stored or ranked; what a reader may not see is not read (row level security).

   A suggestion is a comment's (CS-07, CS-08: `build_comments.used_at`) or a reply's (CS-10: `post_attachments.used_at`). Where a
   column is not there yet that kind is left out. The most reused step comes from one function
   (supabase/migrations/20270110120000_cn10_profile_reuse.sql, written, not applied); until it is there, no line is drawn. */

import { pieceAddress } from "@/lib/build/addresses";
import { resolveStepNames } from "@/lib/notifications/stepNumbers";
import { POST_OF_WORK } from "@/lib/openbuilds/workOfPost";
import { stepPhrase } from "@/lib/build/placement";
import { db, socialError } from "@/lib/social/types";

export interface UsedSuggestion {
  id: string;
  /** "Step 4 · Build the homepage", as the build is now; the suggested step's own title when it is no longer there. */
  step: string;
  build: string;
  builder: string | null;
  /** When it was used. */
  at: string;
  /** The step, or its build when the step is gone. */
  to: string;
}

/** The most suggestions read of each kind. */
export const USED_SUGGESTIONS_MAX = 100;

const MISSING_CODES = new Set(["42703", "42P01", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"]);
const isMissing = (error: unknown): boolean => MISSING_CODES.has((error as { code?: string } | null)?.code ?? "");

interface UsedRow {
  id: string;
  build_id: string;
  node_id: string | null;
  used_at: string;
  title: string | null;
}

interface BuildRow {
  id: string;
  slug: string;
  title: string | null;
  creator: { username: string | null } | null;
}

/** PURE: the rows as the feed lists them, newest use first. One whose build cannot be read is left out. */
export function usedSuggestionsOf(rows: readonly UsedRow[], builds: ReadonlyMap<string, BuildRow>, steps: ReadonlyMap<string, string>): UsedSuggestion[] {
  return [...rows]
    .sort((a, b) => Date.parse(b.used_at) - Date.parse(a.used_at))
    .flatMap((row): UsedSuggestion[] => {
      const build = builds.get(row.build_id);
      if (!build) return [];
      const step = steps.get(`${row.build_id}:${row.node_id}`);
      const to = (step && row.node_id ? pieceAddress(build.slug, { kind: "node", id: row.node_id }) : null) ?? `/b2/${build.slug}`;
      return [{ id: row.id, step: step ? stepPhrase(step) : row.title?.trim() || "A step", build: build.title?.trim() || "Untitled build", builder: build.creator?.username?.trim() || null, at: row.used_at, to }];
    });
}

/** The suggestions of this person's that a builder used. Two reads together, then the builds and the steps' numbers. */
export async function listUsedSuggestions(userId: string): Promise<UsedSuggestion[]> {
  const [comments, replies] = await Promise.all([
    db.from("build_comments").select("id, build_id, node_id, used_at, title:snapshot->>title").eq("author_id", userId).eq("work_kind", "suggestion").eq("is_hidden", false).is("deleted_at", null).not("used_at", "is", null).order("used_at", { ascending: false }).limit(USED_SUGGESTIONS_MAX),
    db.from("post_attachments").select(`post_id, position, build_id, node_id, used_at, title:snapshot->>title, post:${POST_OF_WORK}!inner(author_id, hidden_by)`).eq("post.author_id", userId).is("post.hidden_by", null).not("used_at", "is", null).order("used_at", { ascending: false }).limit(USED_SUGGESTIONS_MAX),
  ]);
  for (const response of [comments, replies]) if (response.error && !isMissing(response.error)) throw socialError("listUsedSuggestions", response);
  const rows: UsedRow[] = [
    ...((comments.data ?? []) as unknown as UsedRow[]),
    ...((replies.data ?? []) as unknown as (Omit<UsedRow, "id" | "build_id"> & { post_id: string; position: number; build_id: string | null })[]).flatMap((row) => (row.build_id ? [{ id: `${row.post_id}:${row.position}`, build_id: row.build_id, node_id: row.node_id, used_at: row.used_at, title: row.title }] : [])),
  ];
  const buildIds = [...new Set(rows.map((row) => row.build_id))];
  if (buildIds.length === 0) return [];
  const [builds, steps] = await Promise.all([
    db.from("builds").select("id, slug, title, creator:profiles!builds_creator_id_fkey(username)").in("id", buildIds).in("status", ["published", "gallery"]).limit(buildIds.length),
    resolveStepNames(rows.flatMap((row) => (row.node_id ? [{ buildId: row.build_id, nodeId: row.node_id }] : []))),
  ]);
  if (builds.error) throw socialError("listUsedSuggestions", builds);
  return usedSuggestionsOf(rows, new Map(((builds.data ?? []) as unknown as BuildRow[]).map((row) => [row.id, row])), steps);
}

export interface ReusedStep {
  /** "Step 2", or the piece's name when it has no number. */
  step: string;
  builds: number;
  to: string;
}

/** The person's most reused step, or null: none, or before the migration. */
export async function readMostReusedStep(handle: string): Promise<ReusedStep | null> {
  const response = await db.rpc("get_most_used_step" as never, { p_username: handle } as never);
  if (response.error) {
    if (isMissing(response.error)) return null;
    throw socialError("readMostReusedStep", response);
  }
  const row = ((response.data ?? []) as unknown as { build_id: string; slug: string; node_id: string; builds: number }[])[0];
  if (!row || !(Number(row.builds) > 0)) return null;
  const name = (await resolveStepNames([{ buildId: row.build_id, nodeId: row.node_id }])).get(`${row.build_id}:${row.node_id}`);
  const to = pieceAddress(row.slug, { kind: "node", id: row.node_id });
  // The number alone: the step's name is on the build the line leads to.
  return name && to ? { step: stepPhrase(/^\d/.test(name) ? name.split(" · ")[0] : name), builds: Number(row.builds), to } : null;
}
