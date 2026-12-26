// Posts and replies (UX-04 Parts 2, 4 and 7): reading, writing, moderating and reacting.
//
// One shape of read: named columns, a limit on every list, and the author, the attachments and the spaces embedded so that a page is
// one request. The database is the judge of every write; this module sends the writer's own id and says the refusal in words.

import { currentUserId } from "@/lib/social/types";
import { attachmentPayload, type AttachmentInput } from "./attach";
import { checkBeforeSending } from "./postCheck";
import { onlyReplies, withoutReposts } from "@/lib/reposts/leaveOut";
import { attachmentsEmbed, carriesKind, kindTitleLive, postColumns, readPostsWith } from "./postColumns";
import { ANSWERABLE_KINDS, type PostKind } from "./postKind";
import { storedWords } from "./kinds";
import {
    AUTHOR_EMBED,
  POSTS_PAGE_SIZE,
  PostError,
  SPACES_EMBED,
  db,
  pageLimit,
  postLayerError,
  signedOut,
  toPost,
  unique,
  type Post,
  type PostRow,
  type PostThread,
} from "./types";

export type PostScope = "everyone" | "following" | "spaces";

export interface ListPostsOptions {
  /** One space's root posts. Without it, every root post that is in a space. */
  spaceId?: string;
  /** everyone: every topic. following: the signed-in reader's own, the people they follow and the spaces they belong to. spaces (UX-05): only topics in the spaces the reader belongs to. */
  scope: PostScope;
  /** CM-04: Requests for help: root posts of the three kinds that ask for something (Discuss never). The old `stillOpen` is the same. */
  requests?: boolean;
  stillOpen?: boolean;
  /** CM-04: Not answered: requests for help the starter has not marked answered. On by itself or with `requests`. */
  notAnswered?: boolean;
  /** UX-05: a moderator's read of a space: hidden topics come too (the database lets only moderators read them). */
  includeHidden?: boolean;
  offset?: number;
  limit?: number;
}

export interface PostsPage {
  posts: Post[];
  /** The offset of the next page, or null at the end. */
  next: number | null;
}

/** A space's topics are the root entries in that space (an inner join); every other list includes the topics that are in none. */
const listSelect = (columns: string, inSpace: boolean) =>
  `${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}, post_spaces${inSpace ? "!inner" : ""}(space:spaces(id, slug, name))`;

/**
 * Topics, a page at a time. Everyone is every topic that is not hidden, in a space or in none; a space is that space's topics; Following
 * is the reader's own, the people they follow and the spaces they belong to, and only those (three small reads first, started together).
 */
export async function listPosts(options: ListPostsOptions): Promise<PostsPage> {
  const limit = pageLimit(options.limit);
  const from = Math.max(0, options.offset ?? 0);

  let authors: string[] | null = null;
  let inMySpaces: string[] = [];
  if (options.scope === "following") {
    const me = await currentUserId();
    if (!me) throw signedOut("listPosts");
    const [follows, member] = await Promise.all([
      db.from("follows").select("following_id").eq("follower_id", me).limit(1000),
      db.from("space_members").select("space_id").eq("user_id", me).limit(100),
    ]);
    if (follows.error) throw postLayerError("listPosts", follows);
    if (member.error) throw postLayerError("listPosts", member);
    authors = unique([me, ...((follows.data ?? []) as { following_id: string }[]).map((row) => row.following_id)]);
    const spaceIds = unique(((member.data ?? []) as { space_id: string }[]).map((row) => row.space_id));
    if (spaceIds.length) {
      const linked = await db.from("post_spaces").select("post_id").in("space_id", spaceIds).order("created_at", { ascending: false }).limit(200);
      if (linked.error) throw postLayerError("listPosts", linked);
      inMySpaces = unique(((linked.data ?? []) as { post_id: string }[]).map((row) => row.post_id));
    }
  }

  // UX-05: the spaces tab. The reader's spaces first; none means nothing to read.
  let mySpaceIds: string[] | null = null;
  if (options.scope === "spaces") {
    const me = await currentUserId();
    if (!me) throw signedOut("listPosts");
    const member = await db.from("space_members").select("space_id").eq("user_id", me).limit(100);
    if (member.error) throw postLayerError("listPosts", member);
    mySpaceIds = unique(((member.data ?? []) as { space_id: string }[]).map((row) => row.space_id));
    if (mySpaceIds.length === 0) return { posts: [], next: null };
  }

  const inSpace = Boolean(options.spaceId) || mySpaceIds !== null;
  // RP-04: a list outside a space leaves reposts out. In a space there are none.
  const list = (columns: string, leave: <Q>(query: Q) => Q) => {
    let query = db.from("openbuild_posts").select(listSelect(columns, inSpace)).is("parent_id", null);
    if (!options.includeHidden) query = query.is("hidden_by", null);
    if (options.spaceId) query = query.eq("post_spaces.space_id", options.spaceId);
    if (mySpaceIds) query = query.in("post_spaces.space_id", mySpaceIds);
    if (authors) query = inMySpaces.length ? query.or(`author_id.in.(${authors.join(",")}),id.in.(${inMySpaces.join(",")})`) : query.in("author_id", authors);
    // CM-04: by kind once the kinds are read; before the CM-03 migration, a request was a post marked still open.
    const requests = Boolean(options.requests || options.stillOpen || options.notAnswered);
    if (requests) query = carriesKind(columns) ? query.in("kind", [...ANSWERABLE_KINDS]) : query.eq("still_open", true);
    if (options.notAnswered && carriesKind(columns)) query = query.is("answered_at", null);
    return leave(query).order("created_at", { ascending: false }).range(from, from + limit - 1);
  };
  const response = await readPostsWith((columns) => (inSpace ? list(columns, (query) => query) : withoutReposts((leave) => list(columns, leave as <Q>(query: Q) => Q))));
  if (response.error) throw postLayerError("listPosts", response);
  const rows = (response.data ?? []) as unknown as PostRow[];
  return { posts: rows.map(toPost), next: rows.length < limit ? null : from + rows.length };
}

// Self-references are hinted by column: PostgREST answers PGRST200 to a constraint-name hint between openbuild_posts and itself.
// `openbuild_posts!parent_id(...)` is the replies (one-to-many); `root_id(...)` elsewhere is the post's root (many-to-one).
const threadSelect = (columns: string) => {
  const reply = `${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}`;
  return `${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}, ${SPACES_EMBED}, replies:openbuild_posts!parent_id(${reply}, replies:openbuild_posts!parent_id(${reply}))`;
};

/** The most replies read at the first level, and under each of those. */
export const FIRST_LEVEL_REPLIES = 50;
export const SECOND_LEVEL_REPLIES = 20;
/** The most links read to count the deeper replies. */
const THREAD_EDGES_MAX = 1000;

/** RP-06: the most posts and replies read under a repost. */
const REPOST_ROWS_MAX = 300;

/**
 * One post with its replies two levels deep, their attachments and authors, and the number of replies under each at every depth. At
 * most two requests: the post with its replies embedded, then the thread's (id, parent) pairs to count what lies deeper. Null when
 * there is no such post, or the reader cannot read it.
 *
 * RP-06: a repost can be a thread, and a reply to one of its later posts is a level further down than the embedded read reaches. So with a
 * repost the pairs come with every row under it, by `root_id`, in the same round. Its first post counts every reply in the thread; a later
 * post counts its own. A post of the thread is never counted as a reply.
 */
export async function getPost(id: string): Promise<PostThread | null> {
  const first = await readPostsWith((columns) =>
    db
      .from("openbuild_posts")
      .select(threadSelect(columns))
      .eq("id", id)
      .order("created_at", { referencedTable: "replies", ascending: true })
      .limit(FIRST_LEVEL_REPLIES, { referencedTable: "replies" })
      .order("created_at", { referencedTable: "replies.replies", ascending: true })
      .limit(SECOND_LEVEL_REPLIES, { referencedTable: "replies.replies" })
      .limit(1)
      .maybeSingle(),
  );
  if (first.error) throw postLayerError("getPost", first);
  const row = first.data as unknown as PostRow | null;
  if (!row) return null;

  const threads = Boolean(row.is_repost) && row.id === row.root_id;
  const [edges, under] = await Promise.all([
    db.from("openbuild_posts").select(threads ? "id, parent_id, thread_position" : "id, parent_id").eq("root_id", row.root_id).limit(THREAD_EDGES_MAX),
    threads
      ? db.from("openbuild_posts").select(`${postColumns()}, ${AUTHOR_EMBED}, ${attachmentsEmbed(postColumns())}`).eq("root_id", row.root_id).not("parent_id", "is", null).order("created_at", { ascending: true }).limit(REPOST_ROWS_MAX)
      : null,
  ]);
  if (edges.error) throw postLayerError("getPost", edges);
  if (under?.error) throw postLayerError("getPost", under);
  type Edge = { id: string; parent_id: string | null; thread_position?: number | null };
  const children = new Map<string, Edge[]>();
  for (const edge of (edges.data ?? []) as unknown as Edge[]) {
    if (edge.parent_id) children.set(edge.parent_id, [...(children.get(edge.parent_id) ?? []), edge]);
  }
  const below = (postId: string): number => (children.get(postId) ?? []).reduce((sum, child) => sum + (child.thread_position ? 0 : 1) + below(child.id), 0);
  if (under) return threadOf(row, (under.data ?? []) as unknown as PostRow[], below);

  const build = (node: PostRow): PostThread => ({
    ...toPost(node),
    replyCount: below(node.id),
    replies: (node.replies ?? []).map(build),
  });
  return build(row);
}

/** RP-06: a repost with everything under it, from its rows: its later posts in order, and each post's replies two levels deep. */
export function threadOf(first: PostRow, rows: readonly PostRow[], below: (postId: string) => number): PostThread {
  const inside = new Map<string, PostRow[]>();
  for (const row of rows) if (row.parent_id) inside.set(row.parent_id, [...(inside.get(row.parent_id) ?? []), row]);
  const build = (row: PostRow, deep: number): PostThread => ({
    ...toPost(row),
    replyCount: below(row.id),
    replies: deep === 0 ? [] : (inside.get(row.id) ?? []).filter((one) => !one.thread_position).map((one) => build(one, deep - 1)),
  });
  const later = (inside.get(first.id) ?? []).filter((row) => row.thread_position).sort((a, b) => (a.thread_position ?? 0) - (b.thread_position ?? 0));
  return { ...build(first, 2), ...(later.length > 0 ? { later: later.map((row) => build(row, 2)) } : null) };
}

/* ── writing ── */

export interface PostInput {
  body?: string;
  spaceIds?: string[];
  attachments?: AttachmentInput[];
  aboutBuildId?: string | null;
  aboutNodeId?: string | null;
  stillOpen?: boolean;
  tags?: string[];
  mentionIds?: string[];
  /** CM-03: the kind and title. With the columns live they are written as columns and `body` is the rest; before that the title is put first in the body. */
  kind?: PostKind;
  title?: string;
  /** CM-02: the names of attached files, by their stored path: scanned with the file. */
  fileNames?: Record<string, string>;
}

export interface ReplyInput {
  parentId: string;
  body?: string;
  attachments?: AttachmentInput[];
  aboutBuildId?: string | null;
  aboutNodeId?: string | null;
  mentionIds?: string[];
  fileNames?: Record<string, string>;
}

/**
 * CM-02: the one place a post or reply is written, so the one place it is checked. The check runs on exactly what `create_post` will
 * be given (a draft piece's copy included), and a post it stops is never created: it is in no feed, for anyone, until it has passed.
 */
async function write(
  operation: string,
  payload: Record<string, unknown>,
  attachments: AttachmentInput[] | undefined,
  fileNames: Record<string, string> = {},
  /** MC-14: a prepared post is sent through post_from_proposal, after the same check. */
  send: (body: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown; status?: number | null }> = (body) => db.rpc("create_post", { p: body }),
): Promise<string> {
  const userId = await currentUserId();
  if (!userId) throw signedOut(operation);
  const body = { ...payload, attachments: await Promise.all((attachments ?? []).map(attachmentPayload)) };
  // The words and the tags are both public text.
  const words = [payload.title, payload.body].filter((one): one is string => typeof one === "string").join("\n");
  const tags = Array.isArray(payload.tags) ? (payload.tags as unknown[]).filter((tag): tag is string => typeof tag === "string") : [];
  const text = [words, ...tags].join("\n");
  const asReply = operation === "createReply" || payload.parent_id != null;
  await checkBeforeSending(operation, asReply ? "reply" : "post", text, body.attachments, fileNames);
  const response = await send(body);
  if (response.error) throw postLayerError(operation, response, asReply ? "You can't reply there." : "You can't start a post there.");
  return response.data as string;
}

/** Start a post as the signed-in user, with its spaces, attachments and mentions in one transaction. Returns its id. */
export function createPost(input: PostInput): Promise<string> {
  const titled = input.title !== undefined && input.title.trim() !== "";
  const live = kindTitleLive() === true;
  const stored = titled ? storedWords(input.title ?? "", input.body ?? "", live) : { title: null, body: input.body ?? "" };
  return write(
    "createPost",
    {
      body: stored.body,
      ...(live && stored.title !== null ? { title: stored.title, ...(input.kind ? { kind: input.kind } : null) } : null),
      space_ids: unique(input.spaceIds ?? []),
      about_build_id: input.aboutBuildId ?? null,
      about_node_id: input.aboutNodeId ?? null,
      // CM-04, CM-11: with kinds live, a request is its kind and `still_open` is not written (CM-11's migration drops it).
      ...(live ? null : { still_open: input.stillOpen ?? false }),
      tags: input.tags ?? [],
      mention_ids: unique(input.mentionIds ?? []),
    },
    input.attachments,
    input.fileNames,
  );
}

/** Reply to a post or a reply as the signed-in user. A reply attaches only the replier's own work; the database says so in words. */
export function createReply(input: ReplyInput): Promise<string> {
  return write(
    "createReply",
    {
      parent_id: input.parentId,
      body: input.body ?? "",
      about_build_id: input.aboutBuildId ?? null,
      about_node_id: input.aboutNodeId ?? null,
      mention_ids: unique(input.mentionIds ?? []),
    },
    input.attachments,
    input.fileNames,
  );
}

/** MC-14: a post or reply the builder prepared with a connected tool, exactly as the revision they reviewed holds it. */
export interface ProposalPostInput {
  proposalId: string;
  revision: number;
  /** "mostly_ai" when the builder kept the label; null when they took it off. */
  label: "mostly_ai" | null;
  kind: "help_post" | "reply";
  spaceId: string | null;
  /** The post the reply answers: the post named, or the thread itself. */
  parentId: string | null;
  title: string | null;
  body: string;
  /** The work first, in the proposal's order, then one media attachment per file. */
  attachments: AttachmentInput[];
  fileNames?: Record<string, string>;
}

/**
 * MC-14: Post a prepared post or reply. The database binds it to the builder, the proposal, this revision, its target, its
 * work and files and the label, and makes it once: a second call answers the same post. Nothing else is sent with it.
 */
export function postFromProposal(input: ProposalPostInput): Promise<string> {
  const live = kindTitleLive() === true;
  const payload: Record<string, unknown> =
    input.kind === "help_post"
      ? (() => {
          const stored = storedWords(input.title ?? "", input.body, live);
          return {
            body: stored.body,
            ...(live && stored.title !== null ? { title: stored.title, kind: "ask_for_help" } : null),
            space_ids: input.spaceId ? [input.spaceId] : [],
            about_build_id: null,
            about_node_id: null,
            tags: [],
            mention_ids: [],
          };
        })()
      : { parent_id: input.parentId, body: input.body, about_build_id: null, about_node_id: null, mention_ids: [] };
  return write(input.kind === "reply" ? "createReply" : "createPost", payload, input.attachments, input.fileNames, (p) =>
    db.rpc("post_from_proposal" as never, { _id: input.proposalId, _revision: input.revision, _label: input.label, p } as never),
  );
}

export interface PostEdit {
  body?: string;
  tags?: string[];
  aboutBuildId?: string | null;
  aboutNodeId?: string | null;
  stillOpen?: boolean;
}

/** Change a post's own fields. Only its author can. */
export async function editPost(postId: string, edit: PostEdit): Promise<void> {
  const patch = {
    ...(edit.body !== undefined ? { body: edit.body } : null),
    ...(edit.tags !== undefined ? { tags: edit.tags } : null),
    ...(edit.aboutBuildId !== undefined ? { about_build_id: edit.aboutBuildId } : null),
    ...(edit.aboutNodeId !== undefined ? { about_node_id: edit.aboutNodeId } : null),
    ...(edit.stillOpen !== undefined && kindTitleLive() !== true ? { still_open: edit.stillOpen } : null),
  };
  const response = await db.from("openbuild_posts").update(patch).eq("id", postId).select("id").limit(1);
  if (response.error) throw postLayerError("editPost", response, "You can't change that post.");
  if (!((response.data as unknown[] | null) ?? []).length) throw new PostError("editPost", "Only the author can edit a post or reply.");
}

async function moderate(operation: string, postId: string, patch: (userId: string) => Record<string, unknown>): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw signedOut(operation);
  const response = await db.from("openbuild_posts").update(patch(userId)).eq("id", postId).select("id").limit(1);
  if (response.error) throw postLayerError(operation, response);
  if (!((response.data as unknown[] | null) ?? []).length) throw new PostError(operation, "Only the post's author or a moderator can do that.");
}

/** Pin a post as its root's author or a moderator of its space. */
export const pinPost = (postId: string) => moderate("pinPost", postId, (userId) => ({ pinned_by: userId }));
export const unpinPost = (postId: string) => moderate("unpinPost", postId, () => ({ pinned_by: null }));
/** Hide a post as its root's author or a moderator of its space. It leaves every feed and page but theirs and its author's. */
export const hidePost = (postId: string, reason?: string) =>
  moderate("hidePost", postId, (userId) => ({ hidden_by: userId, hidden_reason: reason?.trim() || null }));
export const unhidePost = (postId: string) => moderate("unhidePost", postId, () => ({ hidden_by: null }));

/* ── liking ── (CM-01: a like is a plain acknowledgement; dislikes and ratings are gone) */

/** Like as the signed-in user. Liking twice is not an error. */
export async function likePost(postId: string): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw signedOut("likePost");
  const response = await db.from("post_likes").insert({ post_id: postId, user_id: userId });
  if (response.error && response.error.code !== "23505") throw postLayerError("likePost", response);
}

export async function unlikePost(postId: string): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw signedOut("unlikePost");
  const response = await db.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
  if (response.error) throw postLayerError("unlikePost", response);
}

export { POSTS_PAGE_SIZE };

/* ── what a reader has seen ── */

/** A reader's mark on a topic is written at most once a minute per topic. */
export const TOPIC_SEEN_EVERY_MS = 60_000;
const lastMarked = new Map<string, number>();

/**
 * Note that the signed-in reader has just opened a topic (topic_reads.seen_at = now), at most once a minute per topic: a call inside the
 * minute does nothing. Private to the reader. Returns whether a write was made.
 */
export async function markTopicSeen(rootId: string, now: number = Date.now()): Promise<boolean> {
  const userId = await currentUserId();
  if (!userId) return false;
  const key = `${userId}:${rootId}`;
  const last = lastMarked.get(key);
  if (last !== undefined && now - last < TOPIC_SEEN_EVERY_MS) return false;
  lastMarked.set(key, now);
  const response = await db
    .from("topic_reads")
    .upsert({ user_id: userId, root_id: rootId, seen_at: new Date(now).toISOString() }, { onConflict: "user_id,root_id" });
  if (response.error) {
    lastMarked.delete(key);
    throw postLayerError("markTopicSeen", response);
  }
  return true;
}

/** Most topics asked about at once, and the most new replies counted for one. */
const NEW_COUNT_TOPICS_MAX = 50;
const NEW_COUNT_PER_TOPIC = 100;

/**
 * How many replies are new to the signed-in reader on each of these topics: replies created after the reader's mark and not written by
 * them, up to 100. A topic with no mark has none new. The reader's own, so it is asked for apart from the Everyone feed, whose answer is
 * the same for everybody.
 */
export async function getNewReplyCounts(rootIds: readonly string[]): Promise<Record<string, number>> {
  const userId = await currentUserId();
  const ids = unique(rootIds).slice(0, NEW_COUNT_TOPICS_MAX);
  if (!userId || !ids.length) return {};
  const marks = await db.from("topic_reads").select("root_id, seen_at").eq("user_id", userId).in("root_id", ids).limit(NEW_COUNT_TOPICS_MAX);
  if (marks.error) throw postLayerError("getNewReplyCounts", marks);
  const rows = (marks.data ?? []) as { root_id: string; seen_at: string }[];
  const counts = await Promise.all(
    rows.map(async (mark) => {
      const response = await onlyReplies((only) =>
        only(db.from("openbuild_posts").select("id").eq("root_id", mark.root_id).not("parent_id", "is", null))
          .is("hidden_by", null)
          .neq("author_id", userId)
          .gt("created_at", mark.seen_at)
          .limit(NEW_COUNT_PER_TOPIC),
      );
      if (response.error) throw postLayerError("getNewReplyCounts", response);
      return [mark.root_id, ((response.data as unknown[] | null) ?? []).length] as const;
    }),
  );
  return Object.fromEntries(counts);
}
