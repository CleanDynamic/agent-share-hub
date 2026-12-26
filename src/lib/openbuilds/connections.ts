// Where posts travel (UX-04 Part 7): the posts about a build, the posts by a person, and how many started from a build.

import { readCardExtras, type CardExtras } from "./cardWork";
import { attachmentsEmbed, readPostsWith } from "./postColumns";
import { isHelpRequest } from "./postKind";
import { onlyReplies } from "@/lib/reposts/leaveOut";
import { AUTHOR_EMBED, SPACES_EMBED, db, pageLimit, postLayerError, toPost, unique, type Post, type PostRow } from "./types";
import { POST_OF_WORK } from "./workOfPost";

export interface PostsAbout {
  /** Posts and replies about the build or one of its steps, newest first. */
  posts: Post[];
  /** How many posts and replies are about each step, by the step's id. */
  countsByStep: Record<string, number>;
}

/** The most posts listed on a build page, and the most links read to count per step. */
export const ABOUT_POSTS_LIMIT = 50;
const ABOUT_COUNT_LIMIT = 1000;

/** Posts and replies about a build or its steps, with counts per step: two requests, started together. */
export async function listPostsAbout(buildId: string): Promise<PostsAbout> {
  const [list, steps] = await Promise.all([
    readPostsWith((columns) =>
      db
        .from("openbuild_posts")
        .select(`${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}, ${SPACES_EMBED}`)
        .eq("about_build_id", buildId)
        .is("hidden_by", null)
        .order("created_at", { ascending: false })
        .limit(ABOUT_POSTS_LIMIT),
    ),
    db.from("openbuild_posts").select("about_node_id").eq("about_build_id", buildId).not("about_node_id", "is", null).is("hidden_by", null).limit(ABOUT_COUNT_LIMIT),
  ]);
  if (list.error) throw postLayerError("listPostsAbout", list);
  if (steps.error) throw postLayerError("listPostsAbout", steps);

  const countsByStep: Record<string, number> = {};
  for (const row of (steps.data ?? []) as { about_node_id: string | null }[]) {
    if (row.about_node_id) countsByStep[row.about_node_id] = (countsByStep[row.about_node_id] ?? 0) + 1;
  }
  return { posts: ((list.data ?? []) as unknown as PostRow[]).map(toPost), countsByStep };
}

export interface PostsBy {
  posts: Post[];
  next: number | null;
}

/** A person's root posts and replies, newest first, a page at a time. */
export async function listPostsBy(userId: string, options: { offset?: number; limit?: number } = {}): Promise<PostsBy> {
  const limit = pageLimit(options.limit);
  const from = Math.max(0, options.offset ?? 0);
  const response = await readPostsWith((columns) =>
    db
      .from("openbuild_posts")
      .select(`${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}, ${SPACES_EMBED}`)
      .eq("author_id", userId)
      .is("hidden_by", null)
      .order("created_at", { ascending: false })
      .range(from, from + limit - 1),
  );
  if (response.error) throw postLayerError("listPostsBy", response);
  const rows = (response.data ?? []) as unknown as PostRow[];
  return { posts: rows.map(toPost), next: rows.length < limit ? null : from + rows.length };
}

/**
 * About how many root posts started from a build: root posts with an attachment from it. The number is shown as "about", so the count
 * is the planner's estimate; a post that attaches two things from one build is counted twice.
 */
export async function countPostsStartedFrom(buildId: string): Promise<number> {
  const response = await db
    .from("post_attachments")
    .select(`post_id, ${POST_OF_WORK}!inner(parent_id)`, { count: "estimated", head: true })
    .eq("build_id", buildId)
    .is("openbuild_posts.parent_id", null);
  if (response.error) throw postLayerError("countPostsStartedFrom", response);
  return response.count ?? 0;
}

/* ── UX-07 Part 2: the build page's Discussed in OpenBuilds ── */

export interface TopicsAbout {
  /** Topics about the build or one of its steps, and topics started from it, once each, newest first. */
  topics: Post[];
  /** Topics about the build or its steps. */
  aboutCount: number;
  /** Replies about the build or its steps. */
  replyCount: number;
  /** Topics started from the build (a root post attaching it, or a part of it), exact up to ABOUT_POSTS_LIMIT. */
  startedCount: number;
  /** For each step with replies about it: how many, and the topic with the most of them. */
  stepReplies: Map<string, { count: number; rootId: string }>;
  /** Whether the maker lets other people start a topic from the build (builds.allow_as_post_source). */
  allowsTopics: boolean;
  /** CM-04: the requests for help that attach each piece, by `helpKey`. */
  helpRequests: HelpRequests;
  /** CN-03 H8: each step's posts, the topics (`rootId`) about it or attaching it, each once, newest first. */
  stepPosts: Map<string, string[]>;
}

/* ── CM-04: requests for help, by the piece they attach ── */

export type HelpSize = "step" | "session" | "part";
export interface HelpRequest {
  postId: string;
  answered: boolean;
  createdAt: string;
}
/** `"step:<node id>"`, `"session:<key>"`, `"part:<key>"`, each with its request posts, oldest first. */
export type HelpRequests = ReadonlyMap<string, readonly HelpRequest[]>;
export const helpKey = (size: HelpSize, key: string): string => `${size}:${key}`;

/** One attachment row of the started-from read: the piece it names and the post it is in. */
export interface PieceRow {
  kind: string;
  node_id: string | null;
  part_key: string | null;
  session_key: string | null;
  post: Post;
}

/**
 * CN-03 H8: each step's posts, newest first: the topics a post or reply about the step is in (`about_node_id`), and the root posts that
 * attach it. Each topic once, by its root's id. What the step's count row reads until CN-00's `piece_relations` is applied.
 */
export function stepPostsOf(about: readonly Post[], started: readonly PieceRow[]): Map<string, string[]> {
  const rows = [
    ...about.flatMap((post) => (post.aboutNodeId ? [{ node: post.aboutNodeId, root: post.rootId, at: post.createdAt }] : [])),
    ...started.flatMap((row) => (row.kind === "step" && row.node_id && !row.post.hiddenBy ? [{ node: row.node_id, root: row.post.rootId, at: row.post.createdAt }] : [])),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const out = new Map<string, string[]>();
  for (const row of rows) {
    const roots = out.get(row.node) ?? [];
    if (!roots.includes(row.root)) out.set(row.node, [...roots, row.root]);
  }
  return out;
}

/**
 * Each step, session and part that a request for help attaches, with those posts, once each, oldest first. A reference and a
 * draft's snapshot both keep the piece's ids, so both count. A post of Discuss, or a reply, is not a request.
 */
export function helpRequestsOf(rows: readonly PieceRow[]): Map<string, HelpRequest[]> {
  const out = new Map<string, HelpRequest[]>();
  for (const row of rows) {
    if (!isHelpRequest(row.post) || row.post.hiddenBy) continue;
    const key = row.kind === "step" && row.node_id ? helpKey("step", row.node_id) : row.kind === "session" && row.session_key ? helpKey("session", row.session_key) : row.kind === "part" && row.part_key ? helpKey("part", row.part_key) : null;
    if (!key) continue;
    const list = out.get(key) ?? [];
    if (!list.some((one) => one.postId === row.post.id)) list.push({ postId: row.post.id, answered: Boolean(row.post.answeredAt), createdAt: row.post.createdAt });
    out.set(key, list);
  }
  for (const list of out.values()) list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return out;
}

/** The started-from read: root posts attaching the build, the post embedded with what a row names. */
const startedSelect = (columns: string) => `post_id, kind, node_id, part_key, session_key, post:${POST_OF_WORK}!inner(${columns}, ${AUTHOR_EMBED}, ${SPACES_EMBED})`;

/** Replies about each step, and the topic that holds most of them. */
export function stepRepliesOf(posts: readonly Post[]): Map<string, { count: number; rootId: string }> {
  const byStep = new Map<string, Map<string, number>>();
  for (const post of posts) {
    if (!post.parentId || !post.aboutNodeId) continue;
    const roots = byStep.get(post.aboutNodeId) ?? new Map<string, number>();
    roots.set(post.rootId, (roots.get(post.rootId) ?? 0) + 1);
    byStep.set(post.aboutNodeId, roots);
  }
  const out = new Map<string, { count: number; rootId: string }>();
  for (const [step, roots] of byStep) {
    let best: [string, number] | null = null;
    let count = 0;
    for (const entry of roots) {
      count += entry[1];
      if (!best || entry[1] > best[1]) best = entry;
    }
    if (best) out.set(step, { count, rootId: best[0] });
  }
  return out;
}

/** UX-09 P1: for each gap (a step tile marked still open), the newest still-open topic about it. From listTopicsAbout's topics. */
export function stillOpenTopicsByNode(topics: readonly Post[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const topic of [...topics].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    // CM-04: a request for help by its kind (`still_open` is no longer written once kinds are live).
    if (topic.parentId === null && isHelpRequest(topic) && topic.aboutNodeId && !out.has(topic.aboutNodeId)) out.set(topic.aboutNodeId, topic.id);
  }
  return out;
}

/** CM-04: on a request's own page: each piece its root post attaches, with that post and its state (the page's own read of it). */
export function helpRequestsOfPost(post: Pick<Post, "id" | "kind" | "parentId" | "stillOpen" | "createdAt" | "attachments">, answered: boolean): Map<string, HelpRequest[]> {
  if (!isHelpRequest(post)) return new Map();
  const one = { postId: post.id, answered, createdAt: post.createdAt };
  const out = new Map<string, HelpRequest[]>();
  for (const attachment of post.attachments) {
    if (attachment.snapshot && (attachment.snapshot as { suggestion?: unknown }).suggestion === true) continue;
    const key = attachment.kind === "step" && attachment.nodeId ? helpKey("step", attachment.nodeId) : attachment.kind === "session" && attachment.sessionKey ? helpKey("session", attachment.sessionKey) : attachment.kind === "part" && attachment.partKey ? helpKey("part", attachment.partKey) : null;
    if (key) out.set(key, [one]);
  }
  return out;
}

/** CM-04: the composer's read: the requests for help that attach this build's pieces (a draft's included). One request. */
export async function listHelpRequests(buildId: string): Promise<HelpRequests> {
  const started = await readPostsWith((columns) => db.from("post_attachments").select(startedSelect(columns)).eq("build_id", buildId).is("post.parent_id", null).is("post.hidden_by", null).limit(ABOUT_POSTS_LIMIT));
  if (started.error) throw postLayerError("listHelpRequests", started);
  const rows = ((started.data ?? []) as unknown as (Omit<PieceRow, "post"> & { post: PostRow | null })[]).flatMap((row) => (row.post ? [{ ...row, post: toPost(row.post) }] : []));
  return helpRequestsOf(rows);
}

/** Everything the build page says about where the build is discussed: three requests, started together, one round. */
export async function listTopicsAbout(buildId: string): Promise<TopicsAbout> {
  const [about, started, allow] = await Promise.all([
    listPostsAbout(buildId),
    readPostsWith((columns) => db.from("post_attachments").select(startedSelect(columns)).eq("build_id", buildId).is("post.parent_id", null).is("post.hidden_by", null).limit(ABOUT_POSTS_LIMIT)),
    db.from("builds").select("allow_as_post_source").eq("id", buildId).limit(1).maybeSingle(),
  ]);
  if (started.error) throw postLayerError("listTopicsAbout", started);
  if (allow.error) throw postLayerError("listTopicsAbout", allow);

  const startedRows = ((started.data ?? []) as unknown as (Omit<PieceRow, "post"> & { post: PostRow | null })[]).flatMap((row) => (row.post ? [{ ...row, post: toPost(row.post) }] : []));
  const startedPosts = startedRows.map((row) => row.post);
  const roots = about.posts.filter((post) => post.parentId === null);
  const seen = new Set<string>();
  const topics = [...roots, ...startedPosts]
    .filter((post) => (seen.has(post.id) ? false : (seen.add(post.id), true)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    topics,
    aboutCount: roots.length,
    replyCount: about.posts.length - roots.length,
    startedCount: unique(startedPosts.map((post) => post.id)).length,
    stepReplies: stepRepliesOf(about.posts),
    allowsTopics: (allow.data as { allow_as_post_source?: boolean } | null)?.allow_as_post_source !== false,
    helpRequests: helpRequestsOf(startedRows),
    stepPosts: stepPostsOf(about.posts, startedRows),
  };
}

/* ── UX-09 Part 2: the Rebuilds tab's rebuilds that were made in reply ── */

/** The most attachments the Rebuilds tab reads: enough for its page of cards (REBUILDS_PAGE_SIZE) with room for more than one reply. */
export const MADE_IN_REPLY_LIMIT = 100;

export interface MadeInReply {
  replyId: string;
  rootId: string;
  /** The topic's author's handle, no @. */
  handle: string;
}

interface MadeInReplyRow {
  build_id: string;
  post: { id: string; root_id: string; created_at: string; root?: { author?: { username: string | null } | { username: string | null }[] | null } | null } | null;
}

/** Replies that attach a rebuild of the build, read by the source (builds.parent_build_id), so the read starts with the cards. */
const MADE_IN_REPLY_SELECT =
  `build_id, build:builds!inner(parent_build_id), post:${POST_OF_WORK}!inner(id, root_id, parent_id, hidden_by, created_at, root:root_id(author:profiles!openbuild_posts_author_id_fkey(username)))`;

/** For each rebuild of the build attached to a reply (as a build), the newest such reply and the topic's author. One request. */
export async function listRebuildsMadeInReply(sourceBuildId: string): Promise<Map<string, MadeInReply>> {
  const response = await onlyReplies(
    (only) =>
      only(db.from("post_attachments").select(MADE_IN_REPLY_SELECT).eq("build.parent_build_id", sourceBuildId).eq("kind", "build").not("post.parent_id", "is", null))
        .is("post.hidden_by", null)
        .limit(MADE_IN_REPLY_LIMIT),
    "post.thread_position",
  );
  if (response.error) throw postLayerError("listRebuildsMadeInReply", response);
  const out = new Map<string, MadeInReply & { at: string }>();
  for (const row of (response.data ?? []) as unknown as MadeInReplyRow[]) {
    const author = row.post?.root?.author;
    const handle = (Array.isArray(author) ? author[0] : author)?.username;
    if (!row.post || !handle) continue;
    const held = out.get(row.build_id);
    if (held && held.at >= row.post.created_at) continue;
    out.set(row.build_id, { replyId: row.post.id, rootId: row.post.root_id, handle, at: row.post.created_at });
  }
  return new Map([...out].map(([id, { at: _at, ...made }]) => [id, made]));
}

/* ── UX-07 Part 3: a profile's Topics tab ── */

export interface TopicRoot {
  id: string;
  handle: string | null;
  body: string;
}

export interface TopicsBy extends PostsBy {
  /** The topics the person's replies are in, by id: who started each and its words (for `Replied to @maya · <heading>`). */
  roots: Map<string, TopicRoot>;
  extras: CardExtras;
}

/** A person's topics and replies, newest first, with what their cards need: the page, then its extras and the replies' topics together. */
export async function listTopicsBy(userId: string, options: { offset?: number; limit?: number } = {}): Promise<TopicsBy> {
  const page = await listPostsBy(userId, options);
  const rootIds = unique(page.posts.flatMap((post) => (post.parentId ? [post.rootId] : [])));
  const [extras, roots] = await Promise.all([
    readCardExtras(page.posts),
    rootIds.length
      ? db.from("openbuild_posts").select(`id, body, ${AUTHOR_EMBED}`).in("id", rootIds).limit(rootIds.length)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (roots.error) throw postLayerError("listTopicsBy", roots);
  const byId = new Map<string, TopicRoot>();
  for (const row of (roots.data ?? []) as unknown as { id: string; body: string; author: { username: string | null } | null }[]) {
    byId.set(row.id, { id: row.id, handle: row.author?.username ?? null, body: row.body });
  }
  return { ...page, roots: byId, extras };
}
