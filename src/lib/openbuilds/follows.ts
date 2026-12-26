// CM-09: following a post, read and written defensively.
//
// `post_follows` comes from supabase/migrations/20261218120000_cm09_follow.sql (written, not applied). The way `postColumns.ts` learns
// about CM-03's columns: the first read that finds the table missing (Postgres 42P01, PostgREST PGRST205 or PGRST200, by code, never
// by words) is remembered, and every read after that answers "off" without asking. Off means nothing is drawn: Your threads, the
// Notifications control and Continue reading wait for the migration. A missing table is never a failure of the page.

import { onlyReplies } from "@/lib/reposts/leaveOut";
import { currentUserId } from "@/lib/social/types";

import { readTitleWith } from "./postColumns";
import { ANSWERABLE_KINDS, isPostKind, type PostKind } from "./postKind";
import { db, postLayerError, signedOut, unique } from "./types";

export type FollowLevel = "all" | "direct" | "muted";
export type FollowReason = "started" | "replied" | "followed" | "mentioned";

export interface PostFollow {
  postId: string;
  level: FollowLevel;
  /** Suggestions for my work: on with any level. */
  suggestions: boolean;
  reason: FollowReason;
  lastReadAt: string | null;
  createdAt: string;
}

/** The defaults the database writes: starting a post hears every reply; replying and being mentioned hear what is said to you. */
export const FOLLOW_DEFAULTS: Readonly<Record<FollowReason, FollowLevel>> = { started: "all", replied: "direct", mentioned: "direct", followed: "direct" };

/** null: not known yet. */
let followsLive: boolean | null = null;

const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);
const isMissingTable = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_TABLE_CODES.has(code);
};

/** Whether the table is known to be there (true), known to be missing (false), or not known yet (null). */
export const postFollowsLive = (): boolean | null => followsLive;

/** For tests: forget what was learned. */
export const forgetPostFollows = (): void => {
  followsLive = null;
};

const LEVELS: readonly FollowLevel[] = ["all", "direct", "muted"];
const REASONS: readonly FollowReason[] = ["started", "replied", "followed", "mentioned"];

interface FollowRow {
  post_id: string;
  level: string;
  suggestions: boolean | null;
  reason: string;
  last_read_at: string | null;
  created_at: string;
}

const FOLLOW_COLUMNS = "post_id, level, suggestions, reason, last_read_at, created_at";

const toFollow = (row: FollowRow): PostFollow => ({
  postId: row.post_id,
  level: (LEVELS as readonly string[]).includes(row.level) ? (row.level as FollowLevel) : "direct",
  suggestions: row.suggestions !== false,
  reason: (REASONS as readonly string[]).includes(row.reason) ? (row.reason as FollowReason) : "followed",
  lastReadAt: row.last_read_at,
  createdAt: row.created_at,
});

/** Run a read of the table; a missing table answers `null` and is remembered. Any other refusal throws. */
async function readFollows<T>(operation: string, run: () => PromiseLike<{ data: T | null; error: unknown; status?: number | null }>): Promise<T | null> {
  if (followsLive === false) return null;
  const response = await run();
  if (response.error) {
    if (isMissingTable(response.error)) {
      followsLive = false;
      return null;
    }
    throw postLayerError(operation, response);
  }
  followsLive = true;
  return response.data;
}

/** The reader's row on one post: `live: false` while the migration is not applied; `follow: null` when they follow it not. */
export async function readPostFollow(rootId: string): Promise<{ live: boolean; follow: PostFollow | null }> {
  const me = await currentUserId();
  if (!me || !rootId) return { live: followsLive === true, follow: null };
  const data = await readFollows<FollowRow[]>("readPostFollow", () => db.from("post_follows").select(FOLLOW_COLUMNS).eq("user_id", me).eq("post_id", rootId).limit(1));
  if (data === null) return { live: false, follow: null };
  return { live: true, follow: data[0] ? toFollow(data[0]) : null };
}

/** CN-09: the reader's rows on these posts, by post. Null while the migration is not applied, signed out, or the read failed. */
export async function readPostLevels(rootIds: readonly string[]): Promise<Map<string, PostFollow> | null> {
  if (rootIds.length === 0) return new Map();
  const me = await currentUserId();
  if (!me) return null;
  const data = await readFollows<FollowRow[]>("readPostLevels", () => db.from("post_follows").select(FOLLOW_COLUMNS).eq("user_id", me).in("post_id", rootIds).limit(rootIds.length)).catch(() => null);
  return data ? new Map(data.map((row) => [row.post_id, toFollow(row)])) : null;
}

/**
 * Change the reader's level or Suggestions for my work on one post. A row that is there keeps its reason; with none, one is written
 * as "followed". The database refuses anyone else's row.
 */
export async function setPostFollow(rootId: string, change: { level?: FollowLevel; suggestions?: boolean }, current: PostFollow | null): Promise<void> {
  const me = await currentUserId();
  if (!me) throw signedOut("setPostFollow");
  const patch = { ...(change.level ? { level: change.level } : null), ...(change.suggestions !== undefined ? { suggestions: change.suggestions } : null) };
  const response = current
    ? await db.from("post_follows").update(patch).eq("user_id", me).eq("post_id", rootId)
    : await db.from("post_follows").insert({ user_id: me, post_id: rootId, level: change.level ?? "direct", suggestions: change.suggestions ?? true, reason: "followed" });
  if (response.error) throw postLayerError("setPostFollow", response);
}

/** The reader opened the post: Continue reading starts after now. Only a row that is there moves; opening a post follows nothing. */
export async function markPostRead(rootId: string, at: string = new Date().toISOString()): Promise<void> {
  if (followsLive !== true) return;
  const me = await currentUserId();
  if (!me || !rootId) return;
  const response = await db.from("post_follows").update({ last_read_at: at }).eq("user_id", me).eq("post_id", rootId);
  if (response.error && !isMissingTable(response.error)) throw postLayerError("markPostRead", response);
}

/* ── Your threads ── */

/** A followed post as Your threads lists it. */
export interface ThreadRoot {
  id: string;
  title: string | null;
  body: string;
  kind: PostKind | null;
  authorId: string;
  createdAt: string;
  /** CN-05: the first space it is posted in, for Home's row. */
  space?: string | null;
}

/** A reply under a followed post: who to and when, never its words. */
export interface ThreadReply {
  id: string;
  rootId: string;
  parentId: string;
  authorId: string;
  createdAt: string;
}

export interface YourThreadsData {
  me: string;
  follows: PostFollow[];
  roots: ThreadRoot[];
  replies: ThreadReply[];
  /** Replies (of these posts) that mention the reader. */
  mentions: ReadonlySet<string>;
}

/** The most posts Your threads reads, and the most replies under them. */
export const THREADS_MAX = 50;
const THREAD_REPLIES_MAX = 1000;

/** Your threads, raw: null while the migration is not applied (nothing is drawn), or signed out. Three reads after the follows, together. */
export async function listYourThreads(): Promise<YourThreadsData | null> {
  const me = await currentUserId();
  if (!me) return null;
  const rows = await readFollows<FollowRow[]>("listYourThreads", () =>
    db.from("post_follows").select(FOLLOW_COLUMNS).eq("user_id", me).neq("level", "muted").order("created_at", { ascending: false }).limit(THREADS_MAX),
  );
  if (rows === null) return null;
  const follows = rows.map(toFollow);
  const ids = unique(follows.map((follow) => follow.postId));
  if (ids.length === 0) return { me, follows, roots: [], replies: [], mentions: new Set() };

  const [roots, replies] = await Promise.all([
    readTitleWith((extra) => db.from("openbuild_posts").select(`id, body, author_id, created_at${extra}, post_spaces(space:spaces(name))`).in("id", ids).is("hidden_by", null).limit(ids.length)),
    onlyReplies((only) => only(db.from("openbuild_posts").select("id, root_id, parent_id, author_id, created_at").in("root_id", ids).not("parent_id", "is", null)).is("hidden_by", null).order("created_at", { ascending: false }).limit(THREAD_REPLIES_MAX)),
  ]);
  if (roots.error) throw postLayerError("listYourThreads", roots);
  if (replies.error) throw postLayerError("listYourThreads", replies);
  const replyRows = (replies.data ?? []) as { id: string; root_id: string; parent_id: string; author_id: string; created_at: string }[];
  const replyIds = replyRows.map((row) => row.id);
  const mentioned = replyIds.length ? await db.from("post_mentions").select("post_id").eq("user_id", me).in("post_id", replyIds).limit(replyIds.length) : { data: [], error: null };
  if (mentioned.error) throw postLayerError("listYourThreads", mentioned);

  return {
    me,
    follows,
    roots: ((roots.data ?? []) as unknown as { id: string; body: string; author_id: string; created_at: string; title?: string | null; kind?: string | null; post_spaces?: { space: { name: string } | null }[] }[]).map((row) => ({
      id: row.id,
      title: row.title ?? null,
      body: row.body,
      kind: isPostKind(row.kind) ? row.kind : null,
      authorId: row.author_id,
      createdAt: row.created_at,
      space: row.post_spaces?.[0]?.space?.name ?? null,
    })),
    replies: replyRows.map((row) => ({ id: row.id, rootId: row.root_id, parentId: row.parent_id, authorId: row.author_id, createdAt: row.created_at })),
    mentions: new Set(((mentioned.data ?? []) as { post_id: string }[]).map((row) => row.post_id)),
  };
}

/* ── Waiting for a first reply ── */

export interface WaitingPost {
  id: string;
  title: string | null;
  body: string;
  kind: PostKind;
  authorId: string;
  createdAt: string;
  space: { id: string; slug: string; name: string } | null;
}

/** How many of the oldest requests are read to find the ones nobody but the starter has answered. */
const WAITING_CANDIDATES = 60;

/**
 * Waiting for a first reply: posts of the three answerable kinds in these spaces with no reply from anyone but the person who started
 * them, oldest first. Empty before CM-03's kinds are there (no post has a kind to ask with).
 */
export async function listWaitingForFirstReply(spaceIds: readonly string[], limit = 5): Promise<WaitingPost[]> {
  const spaces = unique(spaceIds);
  if (spaces.length === 0) return [];
  const roots = await readTitleWith((extra) => {
    const query = db
      .from("openbuild_posts")
      .select(`id, body, author_id, created_at${extra}, post_spaces!inner(space_id, space:spaces(id, slug, name))`)
      .is("parent_id", null)
      .is("hidden_by", null)
      .in("post_spaces.space_id", spaces);
    // Before CM-03 no post has a kind to ask with, so nothing is read.
    return (extra ? query.in("kind", [...ANSWERABLE_KINDS]) : query).order("created_at", { ascending: true }).limit(extra ? WAITING_CANDIDATES : 0);
  });
  if (roots.error) throw postLayerError("listWaitingForFirstReply", roots);
  type Row = { id: string; body: string; author_id: string; created_at: string; kind?: string | null; title?: string | null; post_spaces?: { space: { id: string; slug: string; name: string } | null }[] };
  const rows = ((roots.data ?? []) as unknown as Row[]).filter((row) => isPostKind(row.kind) && ANSWERABLE_KINDS.includes(row.kind));
  if (rows.length === 0) return [];
  const replies = await db.from("openbuild_posts").select("root_id, author_id").in("root_id", rows.map((row) => row.id)).not("parent_id", "is", null).is("hidden_by", null).limit(THREAD_REPLIES_MAX);
  if (replies.error) throw postLayerError("listWaitingForFirstReply", replies);
  return waitingOf(
    rows.map((row) => ({ id: row.id, title: row.title ?? null, body: row.body, kind: row.kind as PostKind, authorId: row.author_id, createdAt: row.created_at, space: row.post_spaces?.[0]?.space ?? null })),
    (replies.data ?? []) as { root_id: string; author_id: string }[],
    limit,
  );
}

/** PURE: the posts no one but their starter has replied to, oldest first. */
export function waitingOf(posts: readonly WaitingPost[], replies: readonly { root_id: string; author_id: string }[], limit: number): WaitingPost[] {
  const starter = new Map(posts.map((post) => [post.id, post.authorId]));
  const answered = new Set(replies.filter((reply) => starter.get(reply.root_id) !== reply.author_id).map((reply) => reply.root_id));
  return posts
    .filter((post) => ANSWERABLE_KINDS.includes(post.kind) && !answered.has(post.id))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(0, limit);
}
