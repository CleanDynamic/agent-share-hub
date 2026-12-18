// CS-10: what an OpenBuilds post keeps beside its words, read and written defensively.
//
// Two things need columns that supabase/migrations/20261205120000_cs10_post_pieces.sql adds (written, not applied):
//   * a post's one state, Answered (`openbuild_posts.answered_at`);
//   * a reply's suggestion the builder took (`post_attachments.used_at`), the suggestion itself being a `step` attachment whose
//     snapshot says `"suggestion": true` and keeps the piece as it was in `was`.
// Until the migration is applied the reads below answer `ready: false` and nothing is offered or written; the posts and replies read
// exactly as they did.

import { currentUserId, type BuildComment } from "@/lib/social/types";

import { db, postLayerError, signedOut, unique } from "./types";
import { readSnapshot, type PieceSnapshot } from "@/lib/social/work";
import { savedIds } from "./pending";

/** `"<post id>:<position>"`: one attachment of one post. */
export const attachmentKey = (postId: string, position: number): string => `${postId}:${position}`;

/** The id a reply's suggestion has on `/compose/<build>?use=`: the comment ids of CS-08 never start with this. */
export const REPLY_USE_PREFIX = "reply:";
export const replyUseId = (postId: string, position: number): string => `${REPLY_USE_PREFIX}${attachmentKey(postId, position)}`;
export const parseReplyUseId = (value: string | null): { postId: string; position: number } | null => {
  if (!value || !value.startsWith(REPLY_USE_PREFIX)) return null;
  const [postId, position] = value.slice(REPLY_USE_PREFIX.length).split(":");
  const at = Number(position);
  return postId && Number.isInteger(at) && at >= 0 ? { postId, position: at } : null;
};

/** Is this attachment's snapshot a suggested edit? */
export const isSuggestionSnapshot = (snapshot: unknown): boolean => typeof snapshot === "object" && snapshot !== null && (snapshot as { suggestion?: unknown }).suggestion === true;

/** The suggestion's snapshot: the edited copy, `was` the piece before the edit. */
export function suggestionSnapshotOf(live: PieceSnapshot, edited: { title: string | null; payload: PieceSnapshot["payload"] }): Record<string, unknown> {
  return {
    type: live.type,
    title: edited.title,
    payload: edited.payload,
    ...(live.source ? { source: live.source } : null),
    was: { title: live.title, payload: live.payload },
  };
}

/** Did the reader change the words, the model or the tool? A suggestion that changes nothing is not sent. */
export function suggestionChangesPiece(live: PieceSnapshot, edited: { title: string | null; payload: PieceSnapshot["payload"] }): boolean {
  const key = (payload: PieceSnapshot["payload"]) => JSON.stringify([payload.text ?? "", payload.model ?? null, payload.tool ?? null]);
  return key(live.payload) !== key(edited.payload) || (live.title ?? "") !== (edited.title ?? "");
}

/** CM-05: what the starter said helped, kept on the post while it is answered. */
export interface AnswerNote {
  note: string | null;
  /** Replies of the same post, in the order the starter chose them. */
  replyIds: readonly string[];
  /** When it was marked answered. */
  at: string | null;
}

export interface PieceState {
  /** False until the migration is applied: nothing below is read, so Answered and suggestions are not offered. */
  ready: boolean;
  /** Root posts that are Answered, by post id. */
  answered: ReadonlySet<string>;
  /** CM-05: false until supabase/migrations/20261216120000_cm05_answer_note.sql is applied: Answered works, with no note. */
  noteReady?: boolean;
  /** CM-05: the note and chosen replies of each answered post, by post id. */
  notes?: ReadonlyMap<string, AnswerNote>;
  /** Suggestions the builder took, by `attachmentKey`, with the day. */
  used: ReadonlyMap<string, string>;
  /** CM-06 Part 5: "Compare with the original" opens CM-08's window on a reply's suggestion. Absent: not offered. */
  compare?: (postId: string, position: number) => void;
  /** CM-10: Report this work and hiding a piece. Absent: before the migration, or where no page reads it. */
  work?: PieceWork;
}

/** CM-10: what the post page does with a piece attached to it. */
export interface PieceWork {
  /** Report this work: opens the report window for the piece. Absent: signed out. */
  report?: (postId: string, position: number, name: string) => void;
  /** A moderator's Hide this work: the moderation view, with where else the snapshot appears. */
  hide?: (postId: string, position: number, name: string) => void;
  unhide?: (postId: string, position: number) => void;
  /** The hidden pieces this reader may see (their own, or as a moderator), by `attachmentKey`. */
  hidden: ReadonlyMap<string, { reason: string; reviewAsked: boolean }>;
  /** Whether this reader shared the post or reply, so may ask for a review. */
  isAuthor: (postId: string) => boolean;
  askReview?: (postId: string, position: number) => void;
}

export const NO_PIECE_STATE: PieceState = { ready: false, answered: new Set(), used: new Map() };

const missingColumn = (error: unknown): boolean => {
  const code = (error as { code?: string } | null)?.code ?? "";
  return code === "42703" || code === "PGRST204" || code === "PGRST200";
};

/** The two columns, read by name for the posts of a page. A missing column is "not applied", never an error. One read each, together. */
export async function readPieceState(postIds: readonly string[]): Promise<PieceState> {
  const ids = unique(savedIds(postIds));
  if (ids.length === 0) return NO_PIECE_STATE;
  const readPosts = (columns: string) => db.from("openbuild_posts").select(columns).in("id", ids).limit(ids.length);
  const [first, attachments] = await Promise.all([
    readPosts("id, answered_at, answer_note, answer_reply_ids"),
    db.from("post_attachments").select("post_id, position, used_at").in("post_id", ids).not("used_at", "is", null).limit(500),
  ]);
  // CM-05: the note's columns may not be there yet; then Answered is read alone, as before.
  const noteReady = !first.error;
  const posts = first.error && missingColumn(first.error) ? await readPosts("id, answered_at") : first;
  if (posts.error) {
    if (missingColumn(posts.error)) return NO_PIECE_STATE;
    throw postLayerError("readPieceState", posts);
  }
  type Row = { id: string; answered_at: string | null; answer_note?: string | null; answer_reply_ids?: string[] | null };
  const rows = (posts.data ?? []) as unknown as Row[];
  const answered = new Set(rows.flatMap((row) => (row.answered_at ? [row.id] : [])));
  const notes = new Map<string, AnswerNote>(
    rows.flatMap((row) => (row.answered_at ? [[row.id, { note: row.answer_note?.trim() || null, replyIds: row.answer_reply_ids ?? [], at: row.answered_at }] as const] : [])),
  );
  const used = new Map<string, string>();
  if (!attachments.error) {
    for (const row of (attachments.data ?? []) as { post_id: string; position: number; used_at: string }[]) used.set(attachmentKey(row.post_id, row.position), row.used_at);
  }
  return { ready: true, answered, used, noteReady, notes };
}

/** A reply's suggestion as CS-08's flow reads a comment: the build, the step, the edited copy, who and when. Null when it is gone. */
export interface ReplySuggestion {
  id: string;
  buildId: string;
  nodeId: string;
  authorId: string;
  author: { id: string; username: string | null; displayName: string | null; avatarUrl: string | null } | null;
  body: string;
  createdAt: string;
  snapshot: Record<string, unknown>;
  usedAt: string | null;
}

export async function getReplySuggestion(useId: string): Promise<ReplySuggestion | null> {
  const parsed = parseReplyUseId(useId);
  if (!parsed) return null;
  const attachment = await db.from("post_attachments").select("build_id, node_id, snapshot, used_at").eq("post_id", parsed.postId).eq("position", parsed.position).maybeSingle();
  if (attachment.error || !attachment.data) return null;
  const row = attachment.data as { build_id: string | null; node_id: string | null; snapshot: Record<string, unknown> | null; used_at?: string | null };
  if (!row.build_id || !row.node_id || !row.snapshot || !isSuggestionSnapshot(row.snapshot) || !readSnapshot(row.snapshot)) return null;
  const post = await db.from("openbuild_posts").select("author_id, body, created_at, author:profiles!openbuild_posts_author_id_fkey(id, username, display_name, avatar_url)").eq("id", parsed.postId).maybeSingle();
  if (post.error || !post.data) return null;
  const reply = post.data as unknown as { author_id: string; body: string; created_at: string; author: { id: string; username: string | null; display_name: string | null; avatar_url: string | null } | null };
  return {
    id: useId,
    buildId: row.build_id,
    nodeId: row.node_id,
    authorId: reply.author_id,
    author: reply.author ? { id: reply.author.id, username: reply.author.username, displayName: reply.author.display_name, avatarUrl: reply.author.avatar_url } : null,
    body: reply.body,
    createdAt: reply.created_at,
    snapshot: row.snapshot,
    usedAt: row.used_at ?? null,
  };
}

/** CS-08's flow reads a suggestion as a comment; a reply's suggestion is handed to it in that shape. The id is `replyUseId`'s. */
export async function replySuggestionAsComment(useId: string): Promise<BuildComment | null> {
  const found = await getReplySuggestion(useId);
  if (!found) return null;
  return {
    id: found.id,
    buildId: found.buildId,
    nodeId: found.nodeId,
    parentId: null,
    authorId: found.authorId,
    author: found.author,
    body: found.body,
    isHidden: false,
    createdAt: found.createdAt,
    editedAt: null,
    workKind: "suggestion",
    snapshot: found.snapshot,
    usedAt: found.usedAt,
    deletedAt: null,
  };
}

const missingFunction = (error: unknown, status?: number | null): boolean => {
  const code = (error as { code?: string } | null)?.code ?? "";
  return code === "PGRST202" || code === "42883" || status === 404;
};

/**
 * Set or undo Answered, as the person who started the post (the database refuses anyone else). Resolves `true` when it was written,
 * `false` while the function is not there (the migration is not applied), and throws on any other refusal.
 *
 * CM-05: with `what` (the note and the replies that helped), the four-argument function of
 * supabase/migrations/20261216120000_cm05_answer_note.sql is asked first; while it is not there, the two-argument one of CS-10 is,
 * so Answered still works, with no note.
 */
export async function setPostAnswered(postId: string, answered: boolean, what?: { note?: string | null; replyIds?: readonly string[] }): Promise<boolean> {
  if (!(await currentUserId())) throw signedOut("setPostAnswered");
  if (what) {
    const withNote = await db.rpc("set_post_answered" as never, { _post_id: postId, _answered: answered, _note: what.note?.trim() || null, _reply_ids: answered ? [...(what.replyIds ?? [])] : [] } as never);
    if (withNote && !missingFunction(withNote.error, withNote.status)) {
      if (withNote.error) throw postLayerError("setPostAnswered", withNote);
      return true;
    }
  }
  const called = await db.rpc("set_post_answered" as never, { _post_id: postId, _answered: answered } as never);
  if (!called || missingFunction(called.error, called.status)) return false;
  if (called.error) throw postLayerError("setPostAnswered", called);
  return true;
}

/** CS-08's last step for a reply's suggestion: only after the credit is on the builder's step. A no-op until the migration is applied. */
export async function markReplySuggestionUsed(useId: string): Promise<string | null> {
  const parsed = parseReplyUseId(useId);
  if (!parsed) return null;
  if (!(await currentUserId())) throw signedOut("markReplySuggestionUsed");
  const called = await db.rpc("use_post_suggestion" as never, { _post_id: parsed.postId, _position: parsed.position } as never);
  if (!called || missingFunction(called.error, called.status)) return null;
  if (called.error) throw postLayerError("markReplySuggestionUsed", called);
  return typeof called.data === "string" ? called.data : null;
}
