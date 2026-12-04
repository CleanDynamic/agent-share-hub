// CS-13: Home's comment item. One item per build with comments the reader has not seen, shown to its builder and to the people
// who commented on it, and to nobody else: the two sets of builds are the reader's own and the ones they commented on, so the
// rule is in the reads, not in a filter after them. No migration: `build_comments` is readable wherever its build is.
//
// TWO HOPS, each a set of parallel reads ⟦async-parallel⟧:
//   1. the builds the reader made, and the builds they commented on (the ids)
//   2. the comments on those since `since`, by other people, and the title and address of each build
// The newest comment on a build says what it is: a suggestion, an output, or a comment.

import { db } from "@/lib/social/types";

/** The most builds of each kind one read looks at. */
export const COMMENT_ITEM_BUILDS = 100;
/** The most new comments one read counts. Past it the counts are partial. */
export const COMMENT_ITEM_ROWS = 500;

export type CommentItemReason = "built" | "commented";

export interface CommentItem {
  buildId: string;
  slug: string;
  title: string;
  /** New comments by others since the reader last looked: always at least one. */
  count: number;
  /** When the newest of them was posted. */
  at: string;
  /** What the newest is: a comment, a suggestion or an output. */
  newest: "comment" | "suggestion" | "output";
  /** Why the reader is told: they built it, or they commented on it. A builder who also commented is told as the builder. */
  reason: CommentItemReason;
}

interface CommentRow {
  build_id: string;
  author_id: string;
  created_at: string;
  is_hidden?: boolean | null;
  work_kind?: string | null;
  deleted_at?: string | null;
}

const WORK_COLUMNS = "build_id, author_id, created_at, is_hidden, work_kind, deleted_at";
const TEXT_COLUMNS = "build_id, author_id, created_at, is_hidden";

const missingColumn = (error: unknown): boolean => {
  const e = error as { code?: string; message?: string } | null;
  return e?.code === "42703" || e?.code === "PGRST204" || /work_kind|deleted_at/.test(e?.message ?? "");
};

/** The newest comment's kind, from CS-07's `work_kind`: a suggestion or an output, else a comment. */
export const newestKind = (workKind: string | null | undefined): CommentItem["newest"] => (workKind === "suggestion" ? "suggestion" : workKind === "output" ? "output" : "comment");

/** One item per build from the new comments of others, newest first. Comments the reader wrote, hidden or deleted ones are not counted. */
export function commentItemsOf(
  rows: readonly CommentRow[],
  builds: ReadonlyMap<string, { slug: string; title: string; reason: CommentItemReason }>,
  userId: string,
): CommentItem[] {
  const byBuild = new Map<string, CommentItem>();
  for (const row of [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) {
    const build = builds.get(row.build_id);
    if (!build || row.author_id === userId || row.is_hidden || row.deleted_at) continue;
    const held = byBuild.get(row.build_id);
    if (held) held.count += 1;
    else byBuild.set(row.build_id, { buildId: row.build_id, slug: build.slug, title: build.title, count: 1, at: row.created_at, newest: newestKind(row.work_kind), reason: build.reason });
  }
  return [...byBuild.values()];
}

/** The comment items for a reader since `since` (an ISO time). Empty for a reader with no builds and no comments. */
export async function listCommentItems(userId: string, since: string): Promise<CommentItem[]> {
  const [built, commented] = await Promise.all([
    db.from("builds").select("id, slug, title").eq("creator_id", userId).in("status", ["published", "gallery"]).order("updated_at", { ascending: false }).limit(COMMENT_ITEM_BUILDS),
    db.from("build_comments").select("build_id").eq("author_id", userId).order("created_at", { ascending: false }).limit(COMMENT_ITEM_ROWS),
  ]);
  if (built.error) throw built.error;
  if (commented.error) throw commented.error;

  const builds = new Map<string, { slug: string; title: string; reason: CommentItemReason }>();
  for (const row of (built.data ?? []) as { id: string; slug: string; title: string | null }[]) builds.set(row.id, { slug: row.slug, title: row.title?.trim() || "Untitled build", reason: "built" });
  const others = [...new Set(((commented.data ?? []) as { build_id: string }[]).map((row) => row.build_id))].filter((id) => !builds.has(id)).slice(0, COMMENT_ITEM_BUILDS);
  if (others.length > 0) {
    const read = await db.from("builds").select("id, slug, title").in("id", others).in("status", ["published", "gallery"]);
    if (read.error) throw read.error;
    for (const row of (read.data ?? []) as { id: string; slug: string; title: string | null }[]) builds.set(row.id, { slug: row.slug, title: row.title?.trim() || "Untitled build", reason: "commented" });
  }
  if (builds.size === 0) return [];

  const ask = (columns: string) => db.from("build_comments").select(columns).in("build_id", [...builds.keys()]).neq("author_id", userId).gt("created_at", since).order("created_at", { ascending: false }).limit(COMMENT_ITEM_ROWS);
  let response = await ask(WORK_COLUMNS);
  if (response.error && missingColumn(response.error)) response = await ask(TEXT_COLUMNS);
  if (response.error) throw response.error;
  return commentItemsOf((response.data ?? []) as unknown as CommentRow[], builds, userId);
}
