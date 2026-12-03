// CS-09b Part 4: a rebuild started from a comment answers it. The draft remembers which comment (`builds.answers_comment_id`), and
// posting writes one reply under that comment (`build_comments.work_kind 'rebuild'`, `rebuild_build_id`), the rebuild's note as its
// words. Reposting updates that reply; there is never a second one. Every call tolerates the columns not being there yet: it
// does nothing and says so, and the build behaves as CS-09 left it.

import { supabase } from "@/integrations/supabase/client";

const missingColumn = (error: { code?: string; message?: string } | null): boolean =>
  Boolean(error && (error.code === "42703" || error.code === "PGRST204" || error.code === "PGRST200"));

const db = supabase as unknown as { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Remember which comment the draft answers. False when the column is not there yet (nothing written). */
export async function writeAnswersComment(draftId: string, commentId: string): Promise<boolean> {
  const { error } = await db.from("builds").update({ answers_comment_id: commentId }).eq("id", draftId);
  if (missingColumn(error)) return false;
  if (error) throw error;
  return true;
}

export interface AnsweredComment {
  commentId: string;
  /** The comment's author as "@sam", or null when no handle is known. */
  handle: string | null;
}

/**
 * The comment a draft answers, or null: none was chosen, the column is not there, the comment was removed (the column goes null
 * with it) or it was deleted and kept as a tombstone. Null is what hides the line.
 */
export async function readAnsweredComment(draftId: string): Promise<AnsweredComment | null> {
  const { data, error } = await db.from("builds").select("answers_comment_id").eq("id", draftId).maybeSingle();
  if (missingColumn(error)) return null;
  if (error) throw error;
  const commentId = (data as { answers_comment_id?: string | null } | null)?.answers_comment_id ?? null;
  if (!commentId) return null;
  const read = await db
    .from("build_comments")
    .select("id, deleted_at, author:profiles!build_comments_author_profile_fkey(username, display_name)")
    .eq("id", commentId)
    .maybeSingle();
  // deleted_at is CS-07's column: without it nothing is a tombstone.
  const row = missingColumn(read.error)
    ? (await db.from("build_comments").select("id, author:profiles!build_comments_author_profile_fkey(username, display_name)").eq("id", commentId).maybeSingle()).data
    : read.data;
  if (!row || (row as { deleted_at?: string | null }).deleted_at) return null;
  const embed = (row as { author?: unknown }).author;
  const author = (Array.isArray(embed) ? embed[0] : embed) as { username?: string | null; display_name?: string | null } | null;
  const handle = author?.username?.trim() ? `@${author.username.trim().replace(/^@/, "")}` : author?.display_name?.trim() || null;
  return { commentId, handle };
}

export interface RebuildReplyInput {
  /** The build the comment is on: the rebuild's source. */
  sourceBuildId: string;
  /** The rebuild that answers. */
  rebuildId: string;
  /** The comment it answers. */
  commentId: string;
  /** The rebuild's note: the reply's words. */
  note: string;
}

/**
 * Write the rebuild's reply under the comment, or update the one already there. Replies hang one level deep, so a comment that is
 * itself a reply takes the reply under its parent. Returns the reply's id, or null when nothing was written (the columns are not
 * there, the comment is gone or deleted).
 */
export async function postRebuildReply(input: RebuildReplyInput): Promise<string | null> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return null;

  const target = await db.from("build_comments").select("id, parent_id, build_id").eq("id", input.commentId).maybeSingle();
  if (target.error || !target.data) return null;
  const parentId = (target.data as { parent_id: string | null }).parent_id ?? input.commentId;

  const existing = await db
    .from("build_comments")
    .select("id")
    .eq("parent_id", parentId)
    .eq("author_id", userId)
    .eq("rebuild_build_id", input.rebuildId)
    .maybeSingle();
  if (missingColumn(existing.error)) return null;
  if (existing.error) throw existing.error;

  const body = input.note.trim();
  if (existing.data) {
    const id = (existing.data as { id: string }).id;
    const { error } = await db.from("build_comments").update({ body, edited_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    return id;
  }
  const inserted = await db
    .from("build_comments")
    .insert({ build_id: input.sourceBuildId, author_id: userId, parent_id: parentId, body, work_kind: "rebuild", rebuild_build_id: input.rebuildId })
    .select("id")
    .single();
  if (missingColumn(inserted.error)) return null;
  if (inserted.error) throw inserted.error;
  return (inserted.data as { id: string }).id;
}

export interface RebuildReplyTarget {
  rebuildId: string;
  slug: string;
  title: string;
}

/** The rebuild a reply carries, for drawing its card. Null when the column is not there, the reply carries none, or the rebuild cannot be read. */
export async function readRebuildReplyTarget(commentId: string): Promise<RebuildReplyTarget | null> {
  const link = await db.from("build_comments").select("rebuild_build_id").eq("id", commentId).maybeSingle();
  if (missingColumn(link.error)) return null;
  if (link.error) throw link.error;
  const rebuildId = (link.data as { rebuild_build_id?: string | null } | null)?.rebuild_build_id ?? null;
  if (!rebuildId) return null;
  const built = await db.from("builds").select("id, slug, title").eq("id", rebuildId).maybeSingle();
  if (built.error) throw built.error;
  const row = built.data as { id: string; slug: string; title: string } | null;
  return row ? { rebuildId: row.id, slug: row.slug, title: row.title } : null;
}
