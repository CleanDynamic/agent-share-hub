// RP-03: what the sample community's Following, Everyone and profiles hold: get_build_feed and get_profile_feed (supabase/migrations/
// 20270115120400_rp02_feed.sql) over the sample's rows. The same rules in the same order, for people nobody has blocked. Reply groups are
// left out: the sample's replies are read on their posts. DEV ONLY.
import type { BuildFeedRow } from "@/lib/feed/getBuildFeed";
import type { RepostRow } from "@/lib/reposts/types";

import { KIT, KIT_FOLLOWS, PEOPLE } from "./people";
import type { AttachmentRow, SamplePostRow } from "./posts";
import { BUILDS, NODES, calculatorMedia, type BuildRow } from "./work";

const DAY = 24 * 60 * 60_000;
const time = (iso: string | null): number => (iso ? Date.parse(iso) : NaN);

interface Tables {
  reposts: RepostRow[];
  posts: SamplePostRow[];
  attachments: AttachmentRow[];
}

const person = (id: string) => PEOPLE.find((one) => one.id === id)!;
const posted = (build: BuildRow) => build.status !== "draft" && build.published_at !== null;

const buildColumns = (build: BuildRow | undefined) => {
  const maker = build ? person(build.creator_id) : null;
  const cover = calculatorMedia.find((row) => (row as { id: string }).id === build?.cover_media_id) as unknown as Record<string, string | null> | undefined;
  return {
    build_id: build?.id ?? "", slug: build?.slug ?? "", title: build?.title ?? "", outcome: (build?.outcome as string | null) ?? null, shape: (build?.shape as string) ?? "app",
    cover_media_id: (build?.cover_media_id as string | null) ?? null, creator_id: build?.creator_id ?? "", creator_username: maker?.username ?? null, creator_display: maker?.display_name ?? null, creator_avatar: maker?.avatar_url ?? null,
    rebuild_count: (build?.rebuild_count as number) ?? 0, parent_build_id: (build?.parent_build_id as string | null) ?? null, source_title_at_fork: (build?.source_title_at_fork as string | null) ?? null,
    source_handle_at_fork: (build?.source_handle_at_fork as string | null) ?? null, rebuild_note: (build?.rebuild_note as string | null) ?? null, status: build?.status ?? "published", made_for: null,
    cover_bucket: cover?.bucket ?? null, cover_path: cover?.path ?? null, cover_kind: cover?.kind ?? null, cover_poster_path: cover?.poster_path ?? null,
  };
};
const postColumns = (post: SamplePostRow | undefined) => {
  const author = post ? person(post.author_id) : null;
  return {
    post_id: post?.id ?? null, post_created_at: post?.created_at ?? null, post_author_id: author?.id ?? null, post_author_username: author?.username ?? null, post_author_display: author?.display_name ?? null, post_author_avatar: author?.avatar_url ?? null,
    post_body: post ? [post.title, post.body].filter(Boolean).join("\n").slice(0, 1000) : null, post_still_open: post ? post.kind === "ask_for_help" && !post.answered_at : null, post_reply_count: post?.reply_count ?? null,
  };
};

/** Both feeds over these rows, which the caller goes on changing. */
export function sampleFeeds(tables: Tables, reader: string) {
  const { reposts, posts } = tables;
  const followed = new Set(reader === KIT.id ? KIT_FOLLOWS.map((one) => one.id) : []);
  const circle = new Set([...followed, reader]);
  const standing = (key: string) => reposts.filter((row) => row.target_key === key && row.undone_at === null && circle.has(row.user_id)).sort((a, b) => time(b.first_at) - time(a.first_at));
  const reposters = (key: string, on: boolean) => {
    const all = on ? standing(key) : [];
    return { reposters: all.length ? all.slice(0, 3).map((row) => ({ id: row.user_id, username: person(row.user_id).username, display_name: person(row.user_id).display_name, avatar_url: person(row.user_id).avatar_url, at: row.first_at })) : null, reposter_count: all.length || null };
  };
  /** Passed on more than a day after it was posted: it comes with the repost instead. */
  const moved = (key: string, at: string | null) => standing(key).some((row) => time(row.first_at) > time(at) + DAY);
  const root = (post: SamplePostRow) => post.parent_id === null && post.deleted_at === null;

  function get_build_feed(args: Record<string, unknown>): BuildFeedRow[] {
    const following = args.only_following === true;
    const before = args.before ? time(args.before as string) : Infinity;
    const size = Math.min((args.page_size as number) ?? 20, 50);
    const none = { repost_target_kind: null, repost_target_key: null, repost_session_key: null, repost_node_id: null, repost_piece_title: null, repost_original_at: null };
    const rows: BuildFeedRow[] = [];
    for (const build of BUILDS) {
      const key = `build:${build.id}`;
      if (!posted(build) || (following && (!followed.has(build.creator_id) || moved(key, build.published_at)))) continue;
      rows.push({ item_kind: build.parent_build_id ? "rebuild" : "build", item_at: build.published_at!, ...buildColumns(build), ...postColumns(undefined), ...none, ...reposters(key, following) });
    }
    for (const post of posts) {
      const key = `post:${post.id}`;
      if (!root(post) || (following && (!circle.has(post.author_id) || moved(key, post.created_at)))) continue;
      rows.push({ item_kind: "post", item_at: post.created_at, ...buildColumns(undefined), ...postColumns(post), ...none, ...reposters(key, following) });
    }
    if (following) {
      for (const key of new Set(reposts.map((row) => row.target_key))) {
        const [newest] = standing(key);
        if (!newest) continue;
        const build = BUILDS.find((one) => one.id === newest.build_id);
        const post = posts.find((one) => one.id === newest.post_id);
        if (newest.target_kind === "build" && build && followed.has(build.creator_id) && time(newest.first_at) <= time(build.published_at) + DAY) continue;
        if (newest.target_kind === "post" && (!post || (post.parent_id === null && circle.has(post.author_id) && time(newest.first_at) <= time(post.created_at) + DAY))) continue;
        const sessions = ((build as { making?: { sessions_meta?: Record<string, { title?: string }> } } | undefined)?.making?.sessions_meta) ?? {};
        rows.push({
          item_kind: "repost", item_at: newest.first_at, ...buildColumns(newest.target_kind === "post" ? undefined : build), ...postColumns(post),
          repost_target_kind: newest.target_kind, repost_target_key: key, repost_session_key: newest.session_key, repost_node_id: newest.node_id,
          repost_piece_title: newest.node_id ? (NODES.find((node) => node.id === newest.node_id)?.title ?? null) : newest.session_key ? (sessions[newest.session_key]?.title ?? null) : null,
          repost_original_at: post?.created_at ?? build?.published_at ?? null, ...reposters(key, true),
        });
      }
    }
    return rows.filter((row) => time(row.item_at) < before).sort((a, b) => time(b.item_at) - time(a.item_at)).slice(0, size);
  }

  function get_profile_feed(args: Record<string, unknown>): { kind: string; id: string; created_at: string; pinned_position: null }[] {
    const who = PEOPLE.find((one) => one.username === args.p_username);
    const filter = (args.p_filter as string | null) ?? "all";
    const before = args.p_cursor ? time(args.p_cursor as string) : Infinity;
    if (!who) return [];
    const on = (name: string) => filter === "all" || filter === name;
    const row = (kind: string, id: string, at: string) => ({ kind, id, created_at: at, pinned_position: null });
    return [
      ...(on("builds") ? BUILDS.filter((build) => build.creator_id === who.id && posted(build)).map((build) => row("build", build.id, build.published_at!)) : []),
      ...(on("topics") ? posts.filter((post) => post.author_id === who.id && root(post)).map((post) => row("topic", post.id, post.created_at)) : []),
      ...(on("replies") ? posts.filter((post) => post.author_id === who.id && post.parent_id !== null && post.thread_position === null && !post.deleted_at).map((post) => row("reply", post.id, post.created_at)) : []),
      ...(on("reposts") ? reposts.filter((one) => one.user_id === who.id && one.undone_at === null).map((one) => row("repost", one.id, one.first_at)) : []),
    ].filter((one) => time(one.created_at) < before).sort((a, b) => time(b.created_at) - time(a.created_at)).slice(0, (args.p_limit as number | undefined) ?? 20);
  }

  return { get_build_feed, get_profile_feed };
}
