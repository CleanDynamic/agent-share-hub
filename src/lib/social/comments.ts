// Comments on a build and on its parts (RC-P15).
//
// A comment is a build_comments row: on the build, or on one of its parts
// (node_id), or a reply to a top-level comment (parent_id, one level deep).
// The database refuses a part or a parent from another build and a reply to a
// reply (validate_build_comment), refuses a comment on a draft, and keeps
// builds.comment_count by trigger (20261001180000_rc_build_social.sql).
//
// ONE REQUEST A PAGE. A page is the next rows of the build's comments, oldest
// first, top-level and replies together, each with its author embedded
// through build_comments_author_profile_fkey. A reply is always written after
// the comment it answers, so reading in time order never meets a reply before
// its comment: nestComments hangs each reply under its comment, and a caller
// holding several pages nests their rows together. The comments section
// (RC-P17) spends one request here and one on the part counts, two in all.
//
// `after`, NOT `before`. The section lists comments oldest first and pages
// forward, so the cursor is the created_at of the last row held and the next
// page is strictly newer.
//
// THE BODY NEVER LEAVES IN AN ERROR ⟦neoscale-error-monitoring › Privacy⟧. An
// empty or overlong body is refused before any request, and a refusal from the
// database is reported by its code and status only (see types.ts).

import { learnReposts, repostsKnown } from "@/lib/reposts/live";

import {
  COMMENTS_PAGE_SIZE,
  COMMENT_MAX,
  SocialError,
  currentUserId,
  db,
  signedOutError,
  socialError,
  type BuildComment,
  type BuildCommentRow,
  type CommentAuthorRow,
  type CommentOwnWork,
  type CommentOwnWorkRow,
  type CommentPage,
  type CommentThread,
} from "./types";
import { countsOf, emptyCounts, workProblem, type MediaKind, type PieceCounts, type WorkKind } from "./work";

/** The columns a comment is drawn from before CS-07's migration is applied. Never `*`. */
export const TEXT_COMMENT_COLUMNS =
  "id, build_id, node_id, parent_id, author_id, body, is_hidden, created_at, edited_at";

/** CS-07: the columns the migration adds (supabase/migrations/20261203120000_cs07_comment_work.sql). */
export const WORK_COMMENT_COLUMNS = "work_kind, session_key, part_key, snapshot, media_path, media_kind, used_at, used_by, deleted_at";

/** The columns a comment is drawn from. Never `*`. */
export const COMMENT_COLUMNS = `${TEXT_COMMENT_COLUMNS}, ${WORK_COMMENT_COLUMNS}`;

const AUTHOR_EMBED = "author:profiles!build_comments_author_profile_fkey(id, username, display_name, avatar_url)";

/** RP-08: the writer's own work, which comes with the comment it is on. */
const OWN_WORK_EMBED = "work:build_comment_work(position, kind, build_id, session_key, node_id, snapshot, removed, build:builds(slug, title, status))";

/** The comment and its author, in one request, where RP-02's table isn't there. */
export const COMMENT_SELECT_WITHOUT_OWN_WORK = `${COMMENT_COLUMNS}, ${AUTHOR_EMBED}`;

/** The comment, its author and the writer's own work on it, in one request. */
export const COMMENT_SELECT = `${COMMENT_SELECT_WITHOUT_OWN_WORK}, ${OWN_WORK_EMBED}`;

/** The same without the work columns: what the database answers until the CS-07 migration is applied. */
export const TEXT_COMMENT_SELECT = `${TEXT_COMMENT_COLUMNS}, ${AUTHOR_EMBED}`;

/**
 * Does the database have the work columns? Unknown until the first read. A read that is told a column does not exist asks again
 * without them and remembers, so a build page before the migration reads text-only comments and says nothing about it.
 */
let workColumns: boolean | null = null;
/** RP-08: the same for RP-02's table, `build_comment_work`, which came later: only a refusal is remembered. */
let ownWorkMissing = false;

/** Forget what was learned (a test, or a deploy that applied the migration while the page was open). */
export function resetWorkColumns(): void {
  workColumns = null;
  ownWorkMissing = false;
}

/** RP-08: whether a comment can carry the writer's own work, as far as anyone has been told. */
export const commentOwnWorkThere = (): boolean => !ownWorkMissing && workColumns !== false;
/** The write was told there is no such function. */
export function learnNoCommentOwnWork(): void {
  ownWorkMissing = true;
}

const selectNow = (): string => (workColumns === false ? TEXT_COMMENT_SELECT : ownWorkMissing ? COMMENT_SELECT_WITHOUT_OWN_WORK : COMMENT_SELECT);

/** PostgREST says 42703 (Postgres undefined_column) or PGRST204 (no such column in the schema cache) for a column that is not there. */
function missingColumn(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code ?? "";
  return code === "42703" || code === "PGRST204" || code === "PGRST200";
}

/** PostgREST's code for a table it knows nothing of, named inside a read of another. */
const missingTable = (error: unknown): boolean => (error as { code?: string } | null)?.code === "PGRST200";

/**
 * Run a read that names columns; if the work columns are not there, run it again without them. `run` receives the select to use.
 * The first success with the work columns settles the question the other way. RP-08: the writer's own work is let go first, by itself.
 */
async function withWorkColumns<R extends { error: unknown }>(run: (select: string) => PromiseLike<R>): Promise<R> {
  const select = selectNow();
  let first = await run(select);
  if (select === COMMENT_SELECT && first.error && missingTable(first.error)) {
    ownWorkMissing = true;
    first = await run(COMMENT_SELECT_WITHOUT_OWN_WORK);
  }
  if (workColumns !== false && first.error && missingColumn(first.error)) {
    workColumns = false;
    return run(TEXT_COMMENT_SELECT);
  }
  if (!first.error && workColumns === null) workColumns = true;
  return first;
}

function authorOf(embed: BuildCommentRow["author"]): BuildComment["author"] {
  const row: CommentAuthorRow | null = Array.isArray(embed) ? (embed[0] ?? null) : (embed ?? null);
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

const toOwnWork = (row: CommentOwnWorkRow): CommentOwnWork => ({
  position: row.position,
  kind: row.kind,
  buildId: row.build_id,
  sessionKey: row.session_key,
  nodeId: row.node_id,
  snapshot: row.snapshot,
  removed: row.removed,
  build: row.build ?? null,
});

/** One row, as the rest of the app holds it. */
export function toBuildComment(row: BuildCommentRow): BuildComment {
  return {
    id: row.id,
    buildId: row.build_id,
    nodeId: row.node_id,
    parentId: row.parent_id,
    authorId: row.author_id,
    author: authorOf(row.author),
    body: row.body,
    isHidden: row.is_hidden,
    createdAt: row.created_at,
    editedAt: row.edited_at,
    // CS-07: only when the database sent them, so a row from before the migration reads as it always did.
    ...(row.work_kind !== undefined || row.deleted_at !== undefined
      ? {
          workKind: (row.work_kind as WorkKind | null | undefined) ?? null,
          sessionKey: row.session_key ?? null,
          partKey: row.part_key ?? null,
          snapshot: row.snapshot ?? null,
          mediaPath: row.media_path ?? null,
          mediaKind: (row.media_kind as MediaKind | null | undefined) ?? null,
          usedAt: row.used_at ?? null,
          usedBy: row.used_by ?? null,
          deletedAt: row.deleted_at ?? null,
        }
      : null),
    ...(row.work?.length ? { ownWork: row.work.map(toOwnWork).sort((a, b) => a.position - b.position) } : null),
  };
}

function byTime(a: BuildComment, b: BuildComment): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Top-level comments, oldest first, each with its replies, oldest first.
 *
 * A reply whose comment is not among the rows is left out: its comment is
 * hidden from this reader, or on a page not yet read. Pass every page's rows
 * together and a reply finds its comment wherever it was read.
 */
export function nestComments(rows: readonly BuildComment[]): CommentThread[] {
  const ordered = [...rows].sort(byTime);
  const threads: CommentThread[] = [];
  const byId = new Map<string, CommentThread>();
  for (const row of ordered) {
    if (row.parentId !== null) continue;
    if (byId.has(row.id)) continue;
    const thread: CommentThread = { ...row, replies: [] };
    byId.set(row.id, thread);
    threads.push(thread);
  }
  const seen = new Set<string>();
  for (const row of ordered) {
    if (row.parentId === null || seen.has(row.id)) continue;
    const thread = byId.get(row.parentId);
    if (!thread) continue;
    seen.add(row.id);
    thread.replies.push(row);
  }
  return threads;
}

export interface ListCommentsOptions {
  /** At most this many rows, top-level and replies together; defaults to 50. */
  limit?: number;
  /** Rows strictly newer than this created_at: the last row of the page held. */
  after?: string;
}

/**
 * A page of a build's comments, oldest first, top-level comments with their
 * replies nested. One request.
 */
export async function listComments(buildId: string, options: ListCommentsOptions = {}): Promise<CommentPage> {
  const limit = Math.max(1, Math.min(options.limit ?? COMMENTS_PAGE_SIZE, 200));

  const response = await withWorkColumns((select) => {
    let query = db
      .from("build_comments")
      .select(select)
      .eq("build_id", buildId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit);
    if (options.after) query = query.gt("created_at", options.after);
    return query;
  });
  if (response.error) throw socialError("listComments", response, { buildId });
  // The table for the writer's own work comes after the one for reposts: this answer says both are there, on a page that asks nothing else.
  if (commentOwnWorkThere() && repostsKnown() === null) learnReposts(true);

  const rows = ((response.data ?? []) as unknown as BuildCommentRow[]).map(toBuildComment);
  return {
    comments: nestComments(rows),
    rows,
    nextAfter: rows.length < limit ? null : (rows[rows.length - 1]?.createdAt ?? null),
    workAvailable: workColumns === true,
  };
}

/** The most piece-attached comments one count read looks at. */
export const PART_COUNT_LIMIT = 1000;

/** What a count needs of each comment, and which comments name a piece. RP-10: a card's build is read with these in the same request. */
export const PIECE_MARK_SELECT = "node_id, session_key, part_key, work_kind, deleted_at";
export const NAMES_A_PIECE = "node_id.not.is.null,session_key.not.is.null,part_key.not.is.null";
export interface PieceMark {
  node_id: string | null;
  session_key?: string | null;
  part_key?: string | null;
  work_kind?: string | null;
  deleted_at?: string | null;
}
export const countsOfMarks = (marks: readonly PieceMark[]): PieceCounts =>
  marks.length ? countsOf(marks.map((row) => ({ nodeId: row.node_id, sessionKey: row.session_key ?? null, partKey: row.part_key ?? null, workKind: (row.work_kind as WorkKind | null | undefined) ?? null, deletedAt: row.deleted_at ?? null }))) : emptyCounts();

/**
 * How many comments and suggestions each piece of a build carries, in ONE request: the references of every comment on the build
 * that names a step, a session or a part, counted here. A piece with none is absent. Hidden comments are counted only for the
 * readers who can see them, because row-level security decides which rows come back. A comment that was deleted but kept counts
 * for nothing. Before the migration only steps can carry comments, and `suggestions` is always 0.
 */
export async function listPartCommentCounts(buildId: string): Promise<PieceCounts> {
  const response = await withWorkColumns((select) =>
    db
      .from("build_comments")
      .select(select === TEXT_COMMENT_SELECT ? "node_id" : PIECE_MARK_SELECT)
      .eq("build_id", buildId)
      .or(select === TEXT_COMMENT_SELECT ? "node_id.not.is.null" : NAMES_A_PIECE)
      .limit(PART_COUNT_LIMIT),
  );
  if (response.error) throw socialError("listPartCommentCounts", response, { buildId });
  return countsOfMarks((response.data ?? []) as unknown as PieceMark[]);
}

/** Characters as Postgres counts them (char_length), not UTF-16 units. */
function characters(text: string): number {
  return [...text].length;
}

/**
 * The body as it will be stored: trimmed, and refused when that leaves
 * nothing or more than COMMENT_MAX characters. Throws before any request.
 * RP-08: a comment that carries the writer's own work may have no words.
 */
export function tidyBody(operation: string, body: string, ids: { buildId?: string; commentId?: string }, mayBeEmpty = false): string {
  const text = typeof body === "string" ? body.trim() : "";
  if ((text.length === 0 && !mayBeEmpty) || characters(text) > COMMENT_MAX) {
    throw new SocialError(operation, "invalid", ids);
  }
  return text;
}

/** CS-07: what a comment carries beside its words. */
export interface CommentWorkInput {
  workKind: WorkKind;
  /** A quote or suggestion: the piece (a suggestion: as edited). */
  snapshot?: Record<string, unknown> | null;
  /** An output: the uploaded file, and what kind it is. */
  mediaPath?: string | null;
  mediaKind?: MediaKind | null;
}

export interface AddCommentInput {
  buildId: string;
  /** The step the comment is about. */
  nodeId?: string | null;
  /** CS-07: the session or part it is about. Needs the migration. */
  sessionKey?: string | null;
  partKey?: string | null;
  /** The top-level comment this one answers. */
  parentId?: string | null;
  body: string;
  /** CS-07: a quote, a suggestion or an output. Needs the migration; without it the comment is refused as invalid, before any request. */
  work?: CommentWorkInput;
}

/**
 * Post a comment as the signed-in reader, and return it as stored.
 *
 * The body is trimmed; an empty one is refused before any request is made.
 */
export async function addComment(input: AddCommentInput): Promise<BuildComment> {
  const ids = { buildId: input.buildId, nodeId: input.nodeId ?? null, parentId: input.parentId ?? null };
  const work = input.work ?? null;
  // Words are required for a comment of words alone; a comment that carries work may have none (the work is the comment).
  const body = work && (input.body ?? "").trim() === "" ? "" : tidyBody("addComment", input.body, { buildId: input.buildId });

  const userId = await currentUserId();
  if (!userId) throw signedOutError("addComment", ids);

  if (work) {
    const problem = workProblem({ workKind: work.workKind, nodeId: input.nodeId, sessionKey: input.sessionKey, partKey: input.partKey, snapshot: work.snapshot, mediaPath: work.mediaPath, mediaKind: work.mediaKind }, userId);
    if (problem) throw new SocialError("addComment", "invalid", ids);
  }
  // Work, and a session or part, need columns that are not there until the migration is applied.
  if ((work || input.sessionKey || input.partKey) && workColumns === false) throw new SocialError("addComment", "invalid", ids);

  const row = {
    build_id: input.buildId,
    author_id: userId,
    body,
    node_id: input.nodeId ?? null,
    parent_id: input.parentId ?? null,
    ...(input.sessionKey ? { session_key: input.sessionKey } : null),
    ...(input.partKey ? { part_key: input.partKey } : null),
    ...(work
      ? {
          work_kind: work.workKind,
          snapshot: work.snapshot ?? null,
          media_path: work.mediaPath ?? null,
          media_kind: work.mediaKind ?? null,
        }
      : null),
  };
  const response = await withWorkColumns((select) => db.from("build_comments").insert(row).select(select).single());
  if (response.error) throw socialError("addComment", response, ids);

  return toBuildComment(response.data as unknown as BuildCommentRow);
}

/**
 * Replace a comment's body as its author, and return it as stored. Only the
 * body and edited_at are written; the database refuses anything else. RP-08:
 * all of its words can go when it carries the writer's own work.
 */
export async function editComment(commentId: string, body: string, carriesWork = false): Promise<BuildComment> {
  const text = tidyBody("editComment", body, { commentId }, carriesWork);

  const userId = await currentUserId();
  if (!userId) throw signedOutError("editComment", { commentId });

  const response = await withWorkColumns((select) =>
    db
      .from("build_comments")
      .update({ body: text, edited_at: new Date().toISOString() })
      .eq("id", commentId)
      .select(select)
      .maybeSingle(),
  );
  if (response.error) throw socialError("editComment", response, { commentId });
  // No row back: not this reader's comment, or gone. Either way, not theirs to edit.
  if (!response.data) throw new SocialError("editComment", "no_access", { commentId });

  return toBuildComment(response.data as unknown as BuildCommentRow);
}

/** What a delete did: the comment had replies, so it stays as "Comment deleted"; or it had none, and it is gone. */
export type DeleteResult = "kept" | "deleted";

/** PostgREST answers a function that is not in the schema with PGRST202 (or 404, or Postgres 42883). */
export function missingFunction(error: unknown, status?: number | null): boolean {
  const code = (error as { code?: string } | null)?.code ?? "";
  return code === "PGRST202" || code === "42883" || status === 404;
}

/**
 * Delete a comment as its author or as an admin. CS-07: through `delete_build_comment`, which keeps the replies of a comment that
 * has any (its words and work are cleared and it reads "Comment deleted") and deletes one that has none. Until the migration is
 * applied the function is not there, and this deletes the row as it always did: its replies go with it.
 */
export async function deleteComment(commentId: string): Promise<DeleteResult> {
  const userId = await currentUserId();
  if (!userId) throw signedOutError("deleteComment", { commentId });

  const called = await db.rpc("delete_build_comment", { _comment_id: commentId });
  if (called && !missingFunction(called.error, called.status)) {
    if (called.error) throw socialError("deleteComment", called, { commentId });
    return called.data === "kept" ? "kept" : "deleted";
  }

  const response = await db.from("build_comments").delete().eq("id", commentId).select("id");
  if (response.error) throw socialError("deleteComment", response, { commentId });
  if (((response.data ?? []) as { id: string }[]).length === 0) {
    throw new SocialError("deleteComment", "no_access", { commentId });
  }
  return "deleted";
}

/**
 * CS-08: the builder marks a suggestion used, through `use_build_suggestion`. Resolves with when it was used; null until the
 * migration is applied (the function is not there), when the credit on the step still stands and the comment stays open.
 */
export async function markSuggestionUsed(commentId: string): Promise<string | null> {
  const userId = await currentUserId();
  if (!userId) throw signedOutError("markSuggestionUsed", { commentId });
  const called = await db.rpc("use_build_suggestion", { _comment_id: commentId });
  if (!called || missingFunction(called.error, called.status)) return null;
  if (called.error) throw socialError("markSuggestionUsed", called, { commentId });
  return typeof called.data === "string" ? called.data : null;
}

/** CS-08: one comment, to open its suggestion in the composer. Null when it is gone or not visible to this reader. */
export async function getComment(commentId: string): Promise<BuildComment | null> {
  const response = await withWorkColumns((select) => db.from("build_comments").select(select).eq("id", commentId).maybeSingle());
  if (response.error || !response.data) return null;
  return toBuildComment(response.data as unknown as BuildCommentRow);
}
