// The new-path feed, as the browser sees it.
//
// ONE REQUEST PER PAGE, and that is the whole reason this module exists. The
// home feed's five legacy tabs issue roughly fifteen queries between them and
// merge and sort the results in the browser; this one calls get_build_feed and
// renders what comes back, in the order it comes back. The ordering is the
// database's answer, not a client-side sort over three separately paged lists —
// which is the thing that cannot be made correct at any number of requests.
//
// A DOMAIN MODULE, not a hook and not a query inside a component. Data access
// on this codebase lives in src/lib/<domain>/ as named typed functions, and
// this is the feed domain's first one. src/lib/build/ is where BUILD access
// lives; the feed reads across four sources and belongs beside them rather
// than inside one of them.
//
// WHY THE ROW TYPE IS HAND-WRITTEN. Every other row shape in this codebase is
// derived from src/integrations/supabase/types.ts, which is generated from the
// live database. get_build_feed lands in that file the next time it is
// regenerated; until then the generated Functions map does not know the name,
// so the call is made through a narrow cast and the row is described here. The
// shape below is the migration's RETURNS TABLE, column for column — if the two
// ever disagree, the migration is right.

import { supabase } from "@/integrations/supabase/client";
import {
  buildLayerError,
  type GalleryBuild,
  type GalleryMedia,
} from "@/lib/build";
import type { Reposter, Reposters } from "@/lib/reposts/line";
import { learnReposts } from "@/lib/reposts/live";
import type { RepostKind, RepostTarget } from "@/lib/reposts/types";

/** What the Builds tab asks for, and what the function defaults to. */
export const FEED_PAGE_SIZE = 20;

/** The four kinds of thing the feed carries. */
export type FeedItemKind = "build" | "rebuild";

/** RP-02: a build, a session, a step or a post that people the reader follows reposted. Following only. */
export type RepostFeedItemKind = "repost";

/** UX-04: the two kinds that carry posts. A function that predates 20261107170000 never returns them. */
export type PostFeedItemKind = "post" | "reply_group";

/**
 * One row of get_build_feed, exactly as the function declares it.
 *
 * snake_case because it is a database row and has not been mapped yet. Nothing
 * outside this file should hold one of these — the mapper below is what the
 * rest of the app consumes.
 */
export interface BuildFeedRow {
  item_kind: FeedItemKind | PostFeedItemKind | RepostFeedItemKind;
  item_at: string;
  build_id: string;
  slug: string;
  title: string;
  outcome: string | null;
  shape: string;
  cover_media_id: string | null;
  creator_id: string;
  creator_username: string | null;
  creator_display: string | null;
  creator_avatar: string | null;
  rebuild_count: number;
  parent_build_id: string | null;
  source_title_at_fork: string | null;
  source_handle_at_fork: string | null;
  rebuild_note: string | null;
  status: string;
  made_for: string[] | null;
  cover_bucket: string | null;
  cover_path: string | null;
  cover_kind: string | null;
  cover_poster_path: string | null;
  /**
   * UX-04: the columns 20261107170000 appends. Optional, because the function before it does not return them: a row without them is
   * an old-kind row and maps as it always did. Null on every row that is not a 'post' or a 'reply_group'.
   */
  post_id?: string | null;
  post_created_at?: string | null;
  post_author_id?: string | null;
  post_author_username?: string | null;
  post_author_display?: string | null;
  post_author_avatar?: string | null;
  /** The first 1000 characters. */
  post_body?: string | null;
  post_still_open?: boolean | null;
  /** Replies in the whole conversation, exact (openbuild_posts.reply_count). */
  post_reply_count?: number | null;
  reply_id?: string | null;
  reply_at?: string | null;
  reply_author_id?: string | null;
  reply_author_username?: string | null;
  reply_author_display?: string | null;
  reply_author_avatar?: string | null;
  reply_body?: string | null;
  /** Replies new to the viewer, counted up to 100; null in the Everyone scope. */
  reply_new_count?: number | null;
  /**
   * RP-02: the columns 20270115120400 appends, for a 'repost' row: what was reposted, a step's or session's own title, and when the thing
   * itself was posted (`item_at` is then the newest repost's). The build's columns are the build's, or the reposted post's are the post's.
   */
  repost_target_kind?: RepostKind | null;
  repost_target_key?: string | null;
  repost_session_key?: string | null;
  repost_node_id?: string | null;
  repost_piece_title?: string | null;
  repost_original_at?: string | null;
  /** The newest three who reposted it, newest first, and how many have. Also on a build, rebuild or post its own card still stands for. */
  reposters?: { id: string; username: string | null; display_name: string | null; avatar_url: string | null; at: string }[] | null;
  reposter_count?: number | null;
}

/**
 * The build's maker, as the function joins them. UI-P27: Home's visitors' book
 * names who did what, and the row already carries the answer.
 */
export interface FeedMaker {
  id: string;
  /** Without the @. Null if their profile has no username. */
  handle: string | null;
  name: string | null;
  avatarUrl: string | null;
}

/**
 * A published build that is nobody's child. Renders as the gallery card,
 * unchanged.
 */
export interface BuildFeedItem {
  kind: "build";
  /** Stable across renders and unique within a page. A React key. */
  key: string;
  /** The keyset cursor this row sits at: published_at. */
  at: string;
  build: GalleryBuild;
  maker: FeedMaker;
  /** CN-08: the followed topic that brought it to Following, by name; absent when a person did. */
  topic?: string;
  /** RP-03: who the reader follows that reposted it. */
  reposted?: Reposters;
}

/**
 * A published build that names a parent. The same card, plus the credit line
 * the gallery already shows and the rebuilder's own account of what changed.
 */
export interface RebuildFeedItem {
  kind: "rebuild";
  key: string;
  at: string;
  build: GalleryBuild;
  maker: FeedMaker;
  /** The first line of the rebuild note, or null. See rebuildDisplay.ts. */
  note: string | null;
  /** CN-08: as on a build. */
  topic?: string;
  reposted?: Reposters;
}

export type FeedItem = BuildFeedItem | RebuildFeedItem;

/** RP-03: a session or a step someone reposted without words: a card of its own, under its builder's name. */
export interface RepostedPiece {
  kind: "piece";
  key: string;
  /** The keyset cursor this row sits at: the newest repost of it. */
  at: string;
  target: Extract<RepostTarget, { kind: "session" | "step" }>;
  build: { id: string; slug: string; title: string; postedAt: string | null; rebuild: boolean };
  builder: FeedMaker;
  /** The step's or the session's own title, or null. */
  title: string | null;
  reposted: Reposters;
}

/** A person on a post or a reply, from the columns the feed row carries. Same shape as FeedMaker. */
export type PostFeedPerson = FeedMaker;

/** UX-04: a topic. */
export interface PostFeedItem {
  kind: "post";
  key: string;
  /** The keyset cursor this row sits at: the post's created_at. */
  at: string;
  postId: string;
  author: PostFeedPerson;
  /** The first 1000 characters of the post's words; empty for a post that is only media or work. */
  body: string;
  stillOpen: boolean;
  /** Replies in the whole conversation, exact. A page does not show a zero. */
  replyCount: number;
  /** RP-03: when it was posted, where `at` is the repost that brought it here. */
  postedAt?: string;
  reposted?: Reposters;
}

/**
 * UX-04: every reply under one topic, as one item. The newest reply, and how many replies are new to the viewer (up to 100).
 * `at` is the newest reply's time, so the group moves up the feed each time someone replies.
 */
export interface ReplyGroupFeedItem {
  kind: "reply_group";
  key: string;
  at: string;
  postId: string;
  root: { author: PostFeedPerson; body: string; createdAt: string; replyCount: number };
  reply: { id: string; author: PostFeedPerson; body: string; at: string };
  /** Replies after the reader's mark, up to 100; 0 with no mark. Null in the Everyone scope, whose answer is the same for everybody: ask getNewReplyCounts. */
  newReplyCount: number | null;
}

export type PostFeedEntry = PostFeedItem | ReplyGroupFeedItem;

export interface BuildFeedPage {
  items: FeedItem[];
  /**
   * UX-04: the page's posts and reply groups, newest first, kept apart from `items` so that nothing which draws `items` has to know
   * them. Empty when the function predates 20261107170000. Merge with `items` by `at` to draw one feed.
   */
  postItems: PostFeedEntry[];
  /** RP-03: the page's reposted sessions and steps, apart for the same reason. Absent on a page kept from before. */
  pieces?: RepostedPiece[];
  /**
   * The cursor for the next page, or null at the end of the feed.
   *
   * Null when the page came back short: a page smaller than the one asked for
   * means the function ran out of rows, and asking again would cost a round
   * trip to be told the same thing. A full last page costs one empty page
   * before the feed stops, which is the ordinary price of keyset paging.
   */
  nextBefore: string | null;
}

export interface GetBuildFeedOptions {
  /**
   * Rows strictly older than this. Omitted for the first page, and thereafter
   * the `at` of the last item held.
   */
  before?: string;
  /** Capped at 50 inside the function, whatever is passed. */
  pageSize?: number;
  /**
   * Only rows whose maker, reproducer or topic author the signed-in reader
   * follows: Home's Following tab (RC-P11). Sent only when true, so every
   * other call is the same request it always was.
   */
  onlyFollowing?: boolean;
}

/**
 * One page of the feed, in one request.
 *
 * The arguments are passed by name because the function's are named and
 * defaulted; omitting `before` lets the database use now() rather than making
 * the browser's clock the cursor, which matters when they disagree.
 */
export async function getBuildFeed(
  options: GetBuildFeedOptions = {}
): Promise<BuildFeedPage> {
  const pageSize = options.pageSize ?? FEED_PAGE_SIZE;

  const args: Record<string, unknown> = { page_size: pageSize };
  if (options.before) args.before = options.before;
  if (options.onlyFollowing === true) args.only_following = true;

  // The cast is the generated types not knowing this function's name yet; see
  // the note at the top of the file. It narrows straight back to BuildFeedRow.
  const { data, error } = await (
    supabase.rpc as unknown as (
      fn: string,
      params: Record<string, unknown>
    ) => Promise<{ data: BuildFeedRow[] | null; error: unknown }>
  )("get_build_feed", args);

  if (error) throw buildLayerError("getBuildFeed", error);

  const rows = data ?? [];
  const items: FeedItem[] = [];
  const postItems: PostFeedEntry[] = [];
  const pieces: RepostedPiece[] = [];
  // RP-03: the columns come from the same migration as `get_repost_state`, so a row that has them says reposts are there.
  if (rows.some((row) => "repost_target_kind" in row)) learnReposts(true);
  for (const row of rows) {
    if (row.item_kind === "repost") {
      const { item, entry, piece } = toReposted(row);
      if (item) items.push(item);
      if (entry) postItems.push(entry);
      if (piece) pieces.push(piece);
    } else if (isPostKind(row.item_kind)) {
      const entry = toPostFeedEntry(row);
      if (entry) postItems.push(entry);
    } else if (isOldKind(row.item_kind)) {
      items.push(toFeedItem(row));
    }
    // A kind this build of the app does not know is left out rather than drawn as something it is not.
  }

  return {
    items,
    postItems,
    pieces,
    nextBefore:
      rows.length < pageSize ? null : rows[rows.length - 1]?.item_at ?? null,
  };
}

// =============================================================================
// The mapper
// =============================================================================

const isPostKind = (kind: string): kind is PostFeedItemKind => kind === "post" || kind === "reply_group";
const isOldKind = (kind: string): kind is FeedItemKind => kind === "build" || kind === "rebuild";

const postPerson = (id: string | null | undefined, handle: string | null | undefined, name: string | null | undefined, avatar: string | null | undefined): PostFeedPerson => ({
  id: id ?? "",
  handle: handle ?? null,
  name: name ?? null,
  avatarUrl: avatar ?? null,
});

/**
 * One 'post' or 'reply_group' row, as the thing Home draws. Null when the row lacks what the kind needs (a row from somewhere else):
 * a half-built post is dropped, never drawn.
 */
export function toPostFeedEntry(row: BuildFeedRow): PostFeedEntry | null {
  if (!row.post_id || !row.post_author_id) return null;
  const author = postPerson(row.post_author_id, row.post_author_username, row.post_author_display, row.post_author_avatar);

  if (row.item_kind === "post") {
    return {
      kind: "post",
      key: `post:${row.post_id}:${row.item_at}`,
      at: row.item_at,
      postId: row.post_id,
      author,
      body: row.post_body ?? "",
      stillOpen: row.post_still_open === true,
      replyCount: row.post_reply_count ?? 0,
      ...repostedOf(row),
    };
  }

  if (row.item_kind === "reply_group") {
    if (!row.reply_id || !row.reply_author_id) return null;
    return {
      kind: "reply_group",
      key: `reply_group:${row.post_id}:${row.item_at}`,
      at: row.item_at,
      postId: row.post_id,
      root: { author, body: row.post_body ?? "", createdAt: row.post_created_at ?? row.item_at, replyCount: row.post_reply_count ?? 0 },
      reply: {
        id: row.reply_id,
        author: postPerson(row.reply_author_id, row.reply_author_username, row.reply_author_display, row.reply_author_avatar),
        body: row.reply_body ?? "",
        at: row.reply_at ?? row.item_at,
      },
      newReplyCount: row.reply_new_count ?? null,
    };
  }

  return null;
}

/**
 * The build a card renders, assembled from one flat feed row.
 *
 * WHY THE NODE LIST IS EMPTY AND THAT IS NOT A DEGRADED CARD. The bodies pick
 * what they show from the node window the gallery query embeds, and every one
 * of them ends at DefaultCardBody, whose chain is cover media -> evidence words
 * -> the outcome set large. A feed row carries the cover and the outcome, so
 * the chain lands on its first link for a build with a cover and its last for
 * one without — which is exactly where a gallery card with the same material
 * lands. What the feed does not get is the prompt excerpt, the comparison table
 * and the variant grid: those need the nodes, and the nodes are the difference
 * between a card and a page of them. Adding them here would put every node of
 * every card on the wire for a body that shows at most one.
 *
 * THE FIELDS SET TO NULL ARE THE ONES NO CARD READS. made_with feeds
 * the gallery's filters, which the feed does not have; hero_node_id and
 * repo_url are read only through nodes that are not here. live_url is the one
 * worth naming: AppCardBody reads it, but only after the live_app node's
 * payload says the app consents to being framed — with no nodes that test is
 * false, so a live_url here could never reach the iframe branch anyway.
 */
function toGalleryBuild(row: BuildFeedRow): GalleryBuild {
  return {
    id: row.build_id,
    creator_id: row.creator_id,
    slug: row.slug,
    title: row.title,
    outcome: row.outcome,
    shape: row.shape,
    status: row.status,
    made_for: row.made_for ?? [],
    made_with: [],
    live_url: null,
    repo_url: null,
    hero_node_id: null,
    cover_media_id: row.cover_media_id,
    // item_at IS published_at on a build and a rebuild row (`toReposted` puts the build's own back on a repost of one).
    published_at: row.item_at,
    parent_build_id: row.parent_build_id,
    rebuild_count: row.rebuild_count,
    rebuild_note: row.rebuild_note,
    source_title_at_fork: row.source_title_at_fork,
    source_handle_at_fork: row.source_handle_at_fork,
    nodes: [],
    media: coverRows(row),
  };
}

/**
 * The cover, as the one-row media list resolveCover() walks.
 *
 * The function returns the cover's bucket, path and kind rather than its id
 * alone because build-media is a private bucket: an id cannot be signed, and
 * the browser needs the path to ask for a URL. A row missing its path — no
 * cover, or a cover row deleted out from under the build — returns an empty
 * list, and the card falls down the chain exactly as a build with no cover has
 * always done.
 */
function coverRows(row: BuildFeedRow): GalleryMedia[] {
  if (!row.cover_media_id || !row.cover_path || !row.cover_bucket) return [];
  return [
    {
      id: row.cover_media_id,
      node_id: null,
      bucket: row.cover_bucket,
      path: row.cover_path,
      kind: row.cover_kind ?? "image",
      // The card scales its picture into the fixed 168px body with object-fit,
      // so the image's own dimensions are never read there. Null is honest
      // here; a guess would not be. BG-P09's feed layout DOES read them, and
      // the honest consequence is that a feed card falls back to the fixed slot
      // — which is the layout the Builds tab still uses. BG-P18 switches it, and
      // that is the prompt that has to widen this query to the post's rows.
      width: null,
      height: null,
      poster_path: row.cover_poster_path,
      duration: null,
      // Not a post entry: one cover row is not the creator's arrangement, and
      // claiming position 0 for it would make postEntriesOf report a
      // single-entry thread the creator never composed.
      post_position: null,
      post_text: null,
    },
  ];
}

/** The build's maker, from the columns every row carries. */
function makerOf(row: BuildFeedRow): FeedMaker {
  return {
    id: row.creator_id,
    handle: row.creator_username,
    name: row.creator_display,
    avatarUrl: row.creator_avatar,
  };
}

/**
 * The first line of a note, or null.
 *
 * A card gets one line; the build's own page renders all of it. Duplicated in
 * spirit from rebuildDisplay.firstLine, which takes the same position for the
 * Rebuilds tab — this file cannot import it without the data layer depending
 * on a component module, which is the wrong direction.
 */
function firstLine(note: string | null): string | null {
  const text = (note ?? "").trim();
  if (!text) return null;
  const line = text.split(/\r?\n/, 1)[0]?.trim() ?? "";
  return line.length > 0 ? line : null;
}

/**
 * A key that is stable across renders and unique within a page.
 *
 * The kind is part of it because one build can appear twice on one page — as
 * itself and as a rebuild — and two React children keyed
 * the same is a rendering bug that looks like a data bug.
 */
function feedKey(row: BuildFeedRow): string {
  return `${row.item_kind}:${row.build_id}:${row.item_at}`;
}

/** One row, as the thing the tab renders. */
export function toFeedItem(row: BuildFeedRow): FeedItem {
  if (row.item_kind === "rebuild") {
    return {
      kind: "rebuild",
      key: feedKey(row),
      at: row.item_at,
      build: toGalleryBuild(row),
      maker: makerOf(row),
      note: firstLine(row.rebuild_note),
      ...repostedOf(row),
    };
  }

  return {
    kind: "build",
    key: feedKey(row),
    at: row.item_at,
    build: toGalleryBuild(row),
    maker: makerOf(row),
    ...repostedOf(row),
  };
}

/** RP-03: who reposted the row's thing, when anyone the reader follows has. */
function repostedOf(row: BuildFeedRow): { reposted?: Reposters } {
  const people = (row.reposters ?? []).map((one): Reposter => ({ id: one.id, handle: one.username, name: one.display_name, avatarUrl: one.avatar_url, at: one.at }));
  return people.length > 0 ? { reposted: { people, count: Math.max(people.length, row.reposter_count ?? 0) } } : {};
}

/**
 * RP-03: a 'repost' row as what Home draws: the build's, rebuild's or post's own card, at the time of its newest repost, or a session's or
 * a step's card. A row that lacks what its kind needs is dropped, as a post's is.
 */
function toReposted(row: BuildFeedRow): { item?: FeedItem; entry?: PostFeedEntry; piece?: RepostedPiece } {
  const key = `repost:${row.repost_target_key}:${row.item_at}`;
  const { reposted } = repostedOf(row);
  if (!reposted) return {};
  if (row.repost_target_kind === "post") {
    const entry = toPostFeedEntry({ ...row, item_kind: "post" });
    return entry?.kind === "post" ? { entry: { ...entry, key, postedAt: row.repost_original_at ?? row.post_created_at ?? undefined } } : {};
  }
  if (!row.build_id) return {};
  if (row.repost_target_kind === "build") {
    const posted = toFeedItem({ ...row, item_kind: row.parent_build_id ? "rebuild" : "build" });
    return { item: { ...posted, key, build: { ...posted.build, published_at: row.repost_original_at ?? null } } };
  }
  const target: RepostedPiece["target"] | null =
    row.repost_target_kind === "session" && row.repost_session_key
      ? { kind: "session", buildId: row.build_id, sessionKey: row.repost_session_key }
      : row.repost_target_kind === "step" && row.repost_node_id
        ? { kind: "step", buildId: row.build_id, nodeId: row.repost_node_id }
        : null;
  if (!target) return {};
  return { piece: { kind: "piece", key, at: row.item_at, target, build: { id: row.build_id, slug: row.slug, title: row.title, postedAt: row.repost_original_at ?? null, rebuild: row.parent_build_id !== null }, builder: makerOf(row), title: row.repost_piece_title?.trim() || null, reposted } };
}
