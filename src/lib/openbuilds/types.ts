// Posts, spaces and where they travel (UX-04): the shapes, the query keys and the one error type.
//
// THE TABLES ARE REACHED THROUGH A CAST. spaces, space_members, posts, post_spaces, post_attachments, post_mentions, post_likes and
// post_reactions are newer than src/integrations/supabase/types.ts, which is generated from the live database. This module uses the
// client typed without a schema, as src/lib/social/types.ts does, and describes every row here, column for column as the migrations
// declare it (supabase/migrations/20261107120000 to 20261107170000). If the two disagree, the migration is right.
//
// ERRORS. The database refuses with plain words of its own: "A reply can attach only your own work." (a raised exception, code
// P0001). Those reach the caller UNCHANGED, as the PostError's message, because they are fixed text that names the rule and holds
// nothing a reader wrote. Every other failure is built from the operation, the code and the status only: a refused insert's details
// can quote a post's words, so the server's message is never copied for them (neoscale-error-monitoring, Privacy).

import { timeoutCause } from "@/lib/query/readLimit";
import { ANSWERABLE_KINDS, isPostKind, type PostKind } from "./postKind";
import { WORK_OF_POST } from "./workOfPost";
import type { RemovedWork } from "@/lib/reposts/types";
import { db } from "@/lib/social/types";
import { signInSentence } from "@/lib/copy/copy";

export { db };

/** Posts in one page, unless the caller asks for fewer. */
export const POSTS_PAGE_SIZE = 20;
/** The most one list returns. */
export const POSTS_MAX = 50;

/** The one shape of a query key in this module: ['posts', '<fn>', ...args]. */
export const postKey = (fn: string, ...args: readonly unknown[]) => ["posts", fn, ...args] as const;
/** CN-09: every reader's Your threads, to read them again when a post is opened. */
export const yourThreadsKeyRoot = ["posts", "listYourThreads"] as const;

export type SpaceWhoCanPost = "anyone" | "members" | "invite";
/** CM-01: nothing ranks. A space's posts are newest first, by when they were posted. The column can still hold `most_replied` or `pinned_first` (UX-04's check allows them); both read as newest. */
export type SpaceOrder = "newest";
export type SpaceView = "thread" | "wall";
export type SpaceRole = "member" | "moderator";

export interface Space {
  id: string;
  slug: string;
  name: string;
  description: string;
  rules: string;
  creatorId: string;
  whoCanPost: SpaceWhoCanPost;
  postOrder: SpaceOrder;
  defaultView: SpaceView;
  createdAt: string;
}

export interface SpaceRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  rules: string;
  creator_id: string;
  who_can_post: SpaceWhoCanPost;
  post_order: string;
  default_view: SpaceView;
  created_at: string;
}

export const SPACE_COLUMNS =
  "id, slug, name, description, rules, creator_id, who_can_post, post_order, default_view, created_at";

export const toSpace = (row: SpaceRow): Space => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  rules: row.rules,
  creatorId: row.creator_id,
  whoCanPost: row.who_can_post,
  postOrder: "newest",
  defaultView: row.default_view,
  createdAt: row.created_at,
});

export interface PostAuthor {
  id: string;
  handle: string | null;
  name: string | null;
  avatarUrl: string | null;
}

export type AttachmentKind = "build" | "part" | "session" | "step" | "media";
/** The four sizes of work. */
export type WorkSize = "build" | "part" | "session" | "step";

export interface PostAttachment {
  position: number;
  kind: AttachmentKind;
  buildId: string | null;
  nodeId: string | null;
  partKey: string | null;
  sessionKey: string | null;
  mediaPath: string | null;
  mediaKind: "image" | "video" | "file" | null;
  /** The copy taken when work from a draft was attached. Null for published work and media. */
  snapshot: Record<string, unknown> | null;
}

/** RP-09: work that was here and has gone: which kind it was, and whether it was deleted or its builder took it out. */
export interface GonePiece {
  position: number;
  kind: WorkSize;
  removed: RemovedWork;
}

export interface PostSpaceRef {
  id: string;
  slug: string;
  name: string;
}

export interface Post {
  /** CM-03: a root post's kind. Null on a reply, and on every post until the CM-03 migration is applied. */
  kind: PostKind | null;
  /** CM-03: a root post's title. Null on a reply, and until the migration is applied (then the body's first line is the heading). */
  title: string | null;
  id: string;
  authorId: string;
  parentId: string | null;
  rootId: string;
  body: string;
  aboutBuildId: string | null;
  aboutNodeId: string | null;
  stillOpen: boolean;
  /** CS-10: when the starter marked it answered; null when not, and on every post where the column is not read. */
  answeredAt?: string | null;
  tags: string[];
  pinnedBy: string | null;
  pinnedAt: string | null;
  hiddenBy: string | null;
  hiddenReason: string | null;
  likeCount: number;
  createdAt: string;
  updatedAt: string;
  author: PostAuthor | null;
  attachments: PostAttachment[];
  /** RP-04: it holds something `attachments` leaves out: a post passed on, or work that has gone. */
  passesOn?: boolean;
  /** RP-09: the work that has gone, each in the place it had. Absent when none has. */
  gone?: GonePiece[];
  /** A root post's spaces. Empty on a reply and on a post in none. */
  spaces: PostSpaceRef[];
  /** Replies in the whole conversation, at every depth, not hidden: exact, kept by the database. A page does not show a zero (UX-03 P8). */
  replyCount: number;
  /** RP-06: a repost with words, whose own author can add to it. */
  isRepost?: boolean;
  /** RP-06: its place in a thread, from 2 to 10. Only a thread's later posts have one: a reply never does. */
  threadPosition?: number;
  /** RP-06: its words and work are gone and its place is kept, for the replies under it. */
  deletedAt?: string;
}

/** A post with its replies, two levels deep; replyCount holds every depth. */
export interface PostThread extends Post {
  replies: PostThread[];
  /** RP-06: on a repost's first post, the thread's later ones in order, each with its own replies. */
  later?: PostThread[];
}

export const POST_COLUMNS =
  "id, author_id, parent_id, root_id, body, about_build_id, about_node_id, still_open, tags, pinned_by, pinned_at, hidden_by, hidden_reason, like_count, reply_count, created_at, updated_at";
/** CM-11: the columns once the kinds are read. A request for help is its kind, so `still_open` is neither read nor written, and
 * supabase/migrations/20261220120000_cm11_still_open.sql can drop it. Before CM-03's migration the old list above is read. */
export const POST_COLUMNS_LIVE = POST_COLUMNS.replace(", still_open", "");
export const AUTHOR_EMBED = "author:profiles!openbuild_posts_author_id_fkey(id, username, display_name, avatar_url)";
export const ATTACHMENTS_EMBED =
  `attachments:${WORK_OF_POST}(position, kind, build_id, node_id, part_key, session_key, media_path, media_kind, snapshot)`;
export const SPACES_EMBED = "post_spaces(space:spaces(id, slug, name))";

interface AttachmentRow {
  position: number;
  /** `post` is RP-02's: words passed on, which a repost's card reads for itself (src/lib/reposts/reads.ts). */
  kind: AttachmentKind | "post";
  build_id: string | null;
  node_id: string | null;
  part_key: string | null;
  session_key: string | null;
  media_path: string | null;
  media_kind: "image" | "video" | "file" | null;
  snapshot: Record<string, unknown> | null;
  /** RP-02's, read once it is there (`attachmentsEmbed`). */
  removed?: string | null;
}

export interface PostRow {
  kind?: string | null;
  title?: string | null;
  id: string;
  author_id: string;
  parent_id: string | null;
  root_id: string;
  body: string;
  about_build_id: string | null;
  about_node_id: string | null;
  /** Read only before CM-03's migration (and gone after CM-11's). */
  still_open?: boolean;
  answered_at?: string | null;
  tags: string[] | null;
  pinned_by: string | null;
  pinned_at: string | null;
  hidden_by: string | null;
  hidden_reason: string | null;
  like_count: number | null;
  /** On a topic's root entry: every reply in the conversation, not hidden. Zero elsewhere. */
  reply_count?: number | null;
  created_at: string;
  updated_at: string;
  /** RP-02's columns, read once they are there (`postColumns.ts`). */
  is_repost?: boolean | null;
  thread_position?: number | null;
  deleted_at?: string | null;
  author?: { id: string; username: string | null; display_name: string | null; avatar_url: string | null } | null;
  attachments?: AttachmentRow[] | null;
  post_spaces?: { space: PostSpaceRef | null }[] | null;
  /** openbuild_posts!root_id(count): the thread, the root itself included. */
  thread?: { count: number }[] | null;
  replies?: PostRow[] | null;
}

/**
 * Whether there is work to draw. Since RP-02's migrations, deleting a step or a build no longer deletes the attachment: posted work leaves a
 * row that names nothing and holds no copy (a removed step keeps its build), and a post passed on names no build at all. None of them is a
 * card. RP-09: `goneOf` keeps why, for the line in its place. A draft's copy with its ids cleared is still its copy.
 */
const isWork = (a: AttachmentRow): a is AttachmentRow & { kind: AttachmentKind } =>
  a.kind === "media" || (a.kind !== "post" && !a.removed && (a.snapshot !== null || (a.build_id !== null && (a.kind !== "step" || a.node_id !== null))));

const REMOVED: ReadonlySet<string> = new Set<RemovedWork>(["step", "session", "build", "builder"]);

function goneOf(rows: readonly AttachmentRow[]): GonePiece[] {
  return rows.flatMap((a) => (a.removed && REMOVED.has(a.removed) && a.kind !== "post" && a.kind !== "media" ? [{ position: a.position, kind: a.kind, removed: a.removed as RemovedWork }] : [])).sort((a, b) => a.position - b.position);
}

export const toPost = (row: PostRow): Post => ({
  kind: isPostKind(row.kind) ? row.kind : null,
  title: typeof row.title === "string" && row.title.trim() !== "" ? row.title : null,
  id: row.id,
  authorId: row.author_id,
  parentId: row.parent_id,
  rootId: row.root_id,
  body: row.body,
  aboutBuildId: row.about_build_id,
  aboutNodeId: row.about_node_id,
  // CM-11: the old column where it is still read; else a request for help by its kind.
  stillOpen: typeof row.still_open === "boolean" ? row.still_open : isPostKind(row.kind) && ANSWERABLE_KINDS.includes(row.kind),
  answeredAt: typeof row.answered_at === "string" ? row.answered_at : null,
  tags: row.tags ?? [],
  pinnedBy: row.pinned_by,
  pinnedAt: row.pinned_at,
  hiddenBy: row.hidden_by,
  hiddenReason: row.hidden_reason,
  likeCount: row.like_count ?? 0,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  author: row.author
    ? { id: row.author.id, handle: row.author.username, name: row.author.display_name, avatarUrl: row.author.avatar_url }
    : null,
  attachments: (row.attachments ?? [])
    .filter(isWork)
    .map((a) => ({
      position: a.position,
      kind: a.kind,
      buildId: a.build_id,
      nodeId: a.node_id,
      partKey: a.part_key,
      sessionKey: a.session_key,
      mediaPath: a.media_path,
      mediaKind: a.media_kind,
      snapshot: a.snapshot,
    }))
    .sort((a, b) => a.position - b.position),
  // RP-09: a row under a repost isn't returned at all when a block or a hide keeps the work from this reader, so the post says it itself.
  ...(row.is_repost || (row.attachments ?? []).some((a) => !isWork(a)) ? { passesOn: true } : null),
  ...((row.attachments ?? []).some((a) => a.removed) ? { gone: goneOf(row.attachments ?? []) } : null),
  spaces: (row.post_spaces ?? []).flatMap((link) => (link.space ? [link.space] : [])),
  replyCount: row.reply_count ?? 0,
  ...(row.is_repost ? { isRepost: true } : null),
  ...(typeof row.thread_position === "number" ? { threadPosition: row.thread_position } : null),
  ...(row.deleted_at ? { deletedAt: row.deleted_at } : null),
});

/** The refusal from the database, or the failure of an operation. See the note at the top of the file. */
export class PostError extends Error {
  readonly operation: string;
  readonly code: string | null;
  readonly status: number | null;

  constructor(operation: string, message: string, code: string | null = null, status: number | null = null) {
    super(message);
    this.name = "PostError";
    this.operation = operation;
    this.code = code;
    this.status = status;
  }
}

/** Plain words for a refused write that the database refused without words of its own (a policy, 42501). */
export function postLayerError(operation: string, response: { error: unknown; status?: number | null }, refusal?: string): PostError {
  const error = response.error && typeof response.error === "object" ? (response.error as { code?: unknown; message?: unknown }) : null;
  const code = typeof error?.code === "string" ? error.code : null;
  const status = typeof response.status === "number" ? response.status : null;
  // A raised exception is the database's own plain words, fixed text with nothing a reader wrote in it.
  // A read the time limit cut keeps a clean marker as its cause, so it is still known as one (lib/query/readLimit.ts).
  const withCause = (made: PostError) => Object.assign(made, timeoutCause(response.error));
  if (code === "P0001" && typeof error?.message === "string") return withCause(new PostError(operation, error.message, code, status));
  if (code === "42501" && refusal) return withCause(new PostError(operation, refusal, code, status));
  return withCause(new PostError(operation, `${operation} failed${code ? ` (${code})` : ""}`, code, status));
}

export const signedOut = (operation: string): PostError => new PostError(operation, signInSentence("post"), null, 401);

/** The ids once each, blanks dropped. */
export const unique = (ids: readonly string[]): string[] => [...new Set(ids.filter((id) => typeof id === "string" && id.length > 0))];

export const pageLimit = (requested: number | undefined): number => Math.max(1, Math.min(requested ?? POSTS_PAGE_SIZE, POSTS_MAX));
