/* SV-10: Home's view model: the shapes `HomeView` takes, and the pure functions that turn what the data layer returns
   into them.

   NOTHING HERE FETCHES. `HomePage` loads, these map, `HomeView` draws; the dev page `vision-home` builds the same shapes
   from the board's sample data. */

import type { PlaqueBuild } from "@/components/brand/Plaque";
import type { Reposters } from "@/lib/reposts/line";
import type { RepostAction } from "@/lib/reposts/live";
import type { RepostTarget } from "@/lib/reposts/types";
import type { RowEngagement } from "@/components/social/EngagementRow";
import { headingOf, topicHref } from "@/components/post/postCardModel";
import type { GalleryBuild } from "@/lib/build/gallery";
import type { Post } from "@/lib/openbuilds";
import type { Classification } from "@/lib/classify/types";
import type { CommentItem } from "@/lib/feed/commentItems";
import type { ActivityEvent } from "@/lib/feed/activity";
import type { FeedItem, FeedItemKind, PostFeedEntry, RepostedPiece } from "@/lib/feed/getBuildFeed";
import { groupEvents } from "@/lib/feed/groupEvents";
import { pieceAddress } from "@/lib/build/addresses";

import type { HomePostItem } from "./homeTopics";

/* ── the feed's kind filter ── */

/** UX-01 P5: the first feed page's query key. Everyone does not depend on the reader (`get_build_feed` reads `auth.uid()` only for follows), so its key carries no viewer and its request need not wait for the session check. Following is the reader's own, so it does. */
export type HomeFeedScope = "everyone" | "following";
export const feedKey = (scope: HomeFeedScope, userId: string | null): readonly unknown[] => (scope === "everyone" ? ["feed", "getBuildFeed", "everyone"] : ["feed", "getBuildFeed", "following", userId]);
export const feedWaitsForSession = (scope: HomeFeedScope): boolean => scope === "following";

export type HomeFilter = "all" | "builds" | "rebuilds" | "asks";

export const HOME_FILTERS: readonly { value: HomeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "builds", label: "Builds" },
  { value: "rebuilds", label: "Rebuilds" },
  // UX-07 P1: the fifth filter is Topics: the topics and the reply groups. Its address stays
  // `?kind=asks`, so a link made before it still lands here.
  { value: "asks", label: "Posts" },
];

const KINDS_OF_FILTER: Record<Exclude<HomeFilter, "all">, readonly HomeFeedItem["kind"][]> = {
  builds: ["build"],
  rebuilds: ["rebuild"],
  asks: ["topic", "reply_group"],
};

/** The filters act on what is loaded, on `kind`, and on nothing else. */
export function matchesFilter(kind: FeedItemKind | HomePostItem["kind"], filter: HomeFilter): boolean {
  return filter === "all" || (KINDS_OF_FILTER[filter] as readonly string[]).includes(kind);
}

/** What an item is to the filters. RP-03: a reposted session or step goes where its build goes. */
export const filterKind = (item: HomeFeedItem): FeedItemKind | HomePostItem["kind"] => (item.kind === "piece" ? (item.piece.build.rebuild ? "rebuild" : "build") : item.kind);

/** A filter from the address: anything else is All. */
export function filterOf(value: string | null): HomeFilter {
  return HOME_FILTERS.some((item) => item.value === value) ? (value as HomeFilter) : "all";
}

/* ── the feed's items ── */

export interface HomePerson {
  /** Stable: chooses the avatar hue. */
  id: string;
  /** Without the @; null when the profile has none. */
  handle: string | null;
  name: string;
  avatarUrl?: string | null;
  /** Force a hue (0–5). The dev fixtures pass it. */
  hue?: number;
}

export interface HomeBuildPost {
  kind: "build";
  key: string;
  at: string;
  /** The build as `FeedPost` reads it: with `post_doc` and its media once the batch read has it. */
  build: GalleryBuild;
  maker: HomePerson;
  modelsUsed: readonly string[];
  plaque: PlaqueBuild;
  classification: Classification | null;
  engagement?: RowEngagement;
  /** RP-01: Repost. */
  repost?: RepostAction;
  /** RP-03: who reposted it, over the card. It takes the place of the card's reason. */
  reposted?: Reposters;
  /** CN-05 H6: why the card is here, after its time. One, or none. */
  reason?: string | null;
  /** CN-05 H3: the heading of the topic the build was posted in answer to. */
  answers?: string | null;
}

export interface HomeRebuildPost {
  kind: "rebuild";
  key: string;
  at: string;
  maker: HomePerson;
  /** The rebuilder's note, or null. */
  note: string | null;
  source: { title: string; handle: string | null };
  /** The rebuild itself, for its build line and its actions. */
  build: GalleryBuild;
  plaque: PlaqueBuild;
  engagement?: RowEngagement;
  repost?: RepostAction;
  reposted?: Reposters;
  reason?: string | null;
  answers?: string | null;
}

/** RP-03: a session or a step someone reposted without words. */
export interface HomePiecePost {
  kind: "piece";
  key: string;
  at: string;
  piece: RepostedPiece;
  repost?: RepostAction;
}

export type HomeFeedItem = HomeBuildPost | HomeRebuildPost | HomePostItem | HomePiecePost;

/** The feed rows Home draws. */
export type HomeFeedRow = FeedItem;

/* ── the columns' rows ── */

export interface HomeSinceRow {
  key: string;
  title: string;
  detail: string;
  at: string;
  /** The canonical page the event is about; absent on the dev page. */
  href?: string;
}

export interface HomeDraftRow {
  id: string;
  title: string;
  untitled: boolean;
  /** "3 sessions · edited 22h ago". */
  meta: string;
}

export interface HomeSessionRow {
  id: string;
  /** The first prompt. */
  title: string;
  /** "10 Oct · In 4 drafts". No tool, no model. */
  meta: string;
}

/** UX-03 P6: how many of the maker's published builds "Your published builds" lists. Home's own; not the composer's GROUP_ROWS. */
export const HOME_BUILD_ROWS = 5;

/** UX-08 P3, CM-11: where Home's Requests for help section goes: OpenBuilds with Requests for help on. */
export const STILL_OPEN_HREF = "/openbuilds?open=1";

/** UX-08 P3: the section shows this many topics. */
export const STILL_OPEN_SHOWN = 3;

/** UX-08 P3: the section's meta line: the reader's spaces, or all of OpenBuilds when nobody is signed in. */
export const STILL_OPEN_META = { spaces: "In My spaces", everyone: "Across OpenBuilds" } as const;
export type StillOpenScope = keyof typeof STILL_OPEN_META;

/** CM-11: Home's requests, in the series' words (was "Still open"; CM-01: no count leads the heading). */
export const REQUESTS_COPY = {
  title: "Requests for help",
  empty: "No requests for help right now.",
  /** The section's heading, and the phone's row into OpenBuilds. */
  row: { spaces: "Requests for help in My spaces", everyone: "Requests for help across OpenBuilds" },
} as const;

/** UX-03 P6: the maker's published builds, for the room when nothing else in it has anything to show. */
export interface HomePublished {
  /** Every build the maker has published, counted in full. */
  total: number;
  /** The newest first, up to HOME_BUILD_ROWS. */
  rows: readonly { id: string; title: string; href: string; slug: string; published: string }[];
}

export interface HomeRequestRow {
  id: string;
  title: string;
  /** UX-08 P3: "@maya · in Claude Code". */
  detail: string;
  href: string;
}

/** UX-08 P3: the still-open topics as Home's rows: the topic's heading, and `@maya · in Claude Code`. A post carries no reward (CS-10). */
export function stillOpenRows(posts: readonly Post[], limit: number = STILL_OPEN_SHOWN): HomeRequestRow[] {
  return posts.slice(0, limit).map((post) => {
    const by = post.author?.handle ? `@${post.author.handle}` : null;
    const space = post.spaces[0]?.name;
    return {
      id: post.id,
      title: headingOf(post) || "A post",
      detail: [by, space ? `in ${space}` : null].filter(Boolean).join(" · "),
      href: topicHref(post.id),
    };
  });
}

export interface HomeEndCard {
  id: string;
  title: string;
  href: string;
  /** "Web app · Supabase · No code changes needed" (card line 1): plain text, empty when the build is not classified. */
  facts: string;
}

/* ── since you were last here (SV-15) ── */

/** A rebuild of the reader's build as Home's row. The person is "@handle", or their name when they have no handle. */
export function sinceRowOf(event: Extract<ActivityEvent, { kind: "rebuild" }>): HomeSinceRow {
  const who = atHandle(event.rebuilder.handle) ?? event.rebuilder.name;
  return { key: event.id, at: event.at, href: `/b2/${event.rebuildSlug}`, title: `${who} rebuilt ${event.buildTitle}`, detail: `"${event.rebuildTitle}"` };
}

/** Rebuilds of the reader's builds since the last visit. Null when there are none: the section is left out. Runs and out-of-date notes are not shown. */
export function sinceSection(events: readonly ActivityEvent[], _seenAt?: number, _now?: number): { rows: HomeSinceRow[] } | null {
  const rows = events.filter((event): event is Extract<ActivityEvent, { kind: "rebuild" }> => event.kind === "rebuild").map(sinceRowOf);
  return rows.length === 0 ? null : { rows };
}

/* ── new comments (CS-13) ── */

/** CS-13: Home's comment item copy. The heading states the fact; the second line says why the reader is shown it. */
export const COMMENT_ITEM_COPY = {
  heading: (count: number): string => `${count} ${count === 1 ? "build has" : "builds have"} new comments`,
  title: (title: string): string => `On ${title}`,
  count: (count: number): string => `${count} new ${count === 1 ? "comment" : "comments"}`,
  newest: { comment: "Commented", suggestion: "Suggested an edit", output: "Added an output" },
  why: { built: "Shown to you because you built this.", commented: "Shown to you because you commented on this." },
} as const;

/** One row per build with new comments: the build, its count and what the newest was, linking to the comments. */
export function commentSection(items: readonly CommentItem[]): { rows: HomeSinceRow[] } | null {
  if (items.length === 0) return null;
  return {
    rows: items.map((item) => ({
      key: `comments:${item.buildId}`,
      at: item.at,
      href: pieceAddress(item.slug, { kind: "comments" }) ?? `/b2/${item.slug}`,
      title: COMMENT_ITEM_COPY.title(item.title),
      detail: `${COMMENT_ITEM_COPY.count(item.count)} · ${COMMENT_ITEM_COPY.newest[item.newest]}. ${COMMENT_ITEM_COPY.why[item.reason]}`,
    })),
  };
}

/** "2 rebuilds of your builds". */
export const sinceHeading = (count: number): string => `${count} ${count === 1 ? "rebuild" : "rebuilds"} of your builds`;

/* ── words ── */

/** "2m", "18m", "1h", "3d", "2w", "5mo", "1y". Empty for a bad date. */
export function shortAgo(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.floor((now - then) / 1000));
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

/** "@maya", or null. */
export function atHandle(handle: string | null | undefined): string | null {
  const clean = (handle ?? "").trim().replace(/^@/, "");
  return clean ? `@${clean}` : null;
}

/** "1 solution", "3 solutions". */
export const solutionsLabel = (n: number) => `${n} ${n === 1 ? "solution" : "solutions"}`;

/* ── the feed ── */

const personOf = (maker: FeedItem["maker"]): HomePerson => ({
  id: maker.id,
  handle: maker.handle,
  name: (maker.name ?? "").trim() || maker.handle || "Someone",
  avatarUrl: maker.avatarUrl,
});

/** What the batch read brings for a build post: the build with its post, and what the feed row does not carry. */
export interface HomePostDetail {
  build: GalleryBuild;
  modelsUsed: readonly string[];
  classification: Classification | null;
}

export interface HomeItemContext {
  details: ReadonlyMap<string, HomePostDetail>;
  engagement: (buildId: string) => RowEngagement | undefined;
  /** RP-03: each thing's Repost. */
  repost?: (target: RepostTarget) => RepostAction | undefined;
  /** CN-05: the topic each build answers, and each row's one reason. */
  answer?: (buildId: string) => string | null;
  reason?: (item: HomeFeedRow) => string | null;
}

/** One feed row as the item Home draws. */
export function homeItemOf(item: HomeFeedRow, context: HomeItemContext): HomeFeedItem {
  const build = item.build;
  const href = `/b2/${build.slug}`;

  const detail = context.details.get(build.id);
  const reposts = { repost: context.repost?.({ kind: "build", buildId: build.id }), reposted: item.reposted };
  // RP-03: one reason a card. Who reposted it is the reason then.
  const reason = item.reposted ? null : (context.reason?.(item) ?? null);
  if (item.kind === "rebuild") {
    return {
      kind: "rebuild",
      key: item.key,
      at: item.at,
      maker: personOf(item.maker),
      note: item.note,
      source: { title: (build.source_title_at_fork ?? "").trim() || "a build", handle: build.source_handle_at_fork },
      build: detail?.build ?? build,
      plaque: build,
      engagement: context.engagement(build.id),
      ...reposts,
      reason,
      answers: context.answer?.(build.id) ?? null,
    };
  }

  return {
    kind: "build",
    key: item.key,
    at: item.at,
    build: detail?.build ?? build,
    maker: personOf(item.maker),
    modelsUsed: detail?.modelsUsed ?? [],
    plaque: build,
    classification: detail?.classification ?? null,
    engagement: context.engagement(build.id),
    ...reposts,
    reason,
    answers: context.answer?.(build.id) ?? null,
  };
}

/** How many loaded items are newer than the last visit. A first visit has none. */
export function newerThan(items: readonly Pick<FeedItem, "at">[], seen: number | null): number {
  if (seen === null) return 0;
  return items.filter((item) => {
    const at = Date.parse(item.at);
    return Number.isFinite(at) && at > seen;
  }).length;
}

/** RP-03: whether the reader's own repost is what brought it here. */
export const broughtBy = (item: { key: string; reposted?: Reposters }, readerId: string | null): boolean => readerId !== null && item.key.startsWith("repost:") && item.reposted?.people[0]?.id === readerId;

/** Prompt 20: the authors of the posts held back as new, newest first, one each, at most `limit`: the floating pill's avatars. */
export function newAuthorsOf(
  items: readonly (Pick<FeedItem, "at"> & { key?: string; reposted?: Reposters; maker?: HomePerson | { id: string; handle?: string | null; name?: string | null; avatarUrl?: string | null }; author?: { id: string; handle?: string | null; name?: string | null; avatarUrl?: string | null }; root?: { author: { id: string; handle?: string | null; name?: string | null; avatarUrl?: string | null } } })[],
  seen: number | null,
  limit = 3,
): HomePerson[] {
  if (seen === null) return [];
  const out = new Map<string, HomePerson>();
  const fresh = items.filter((item) => Date.parse(item.at) > seen).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  for (const item of fresh) {
    // RP-03: what a repost brought is there because of who reposted it.
    const who = (item.key?.startsWith("repost:") ? item.reposted?.people[0] : undefined) ?? item.maker ?? item.author ?? item.root?.author;
    if (!who || out.has(who.id)) continue;
    out.set(who.id, { id: who.id, handle: who.handle ?? null, name: who.name ?? who.handle ?? "Someone", avatarUrl: who.avatarUrl ?? null });
    if (out.size >= limit) break;
  }
  return [...out.values()];
}

/** The items shown: all of them, or, while the pill holds the new ones back, those no newer than the last visit. */
export function shownItems<T extends Pick<FeedItem, "at">>(items: readonly T[], seen: number | null, revealed: boolean): T[] {
  if (revealed || newerThan(items, seen) === 0) return [...items];
  return items.filter((item) => Date.parse(item.at) <= (seen ?? 0));
}

/** The build posts read with the first screen: at 1440 × 900 two or three posts fill it. */
export const FIRST_SCREEN_POSTS = 3;

/** The ids of the first screen's build posts, in order. */
export function firstScreenPosts(items: readonly FeedItem[]): string[] {
  return items.filter((item) => item.kind === "build").slice(0, FIRST_SCREEN_POSTS).map((item) => item.build.id);
}

/* ── one act, one card (CN-05 H3) ── */

/** "Answers ‘Keeping layouts consistent’": the text of a build posted in answer to a topic. */
export const answersLine = (topic: string): string => `Answers ‘${topic}’`;

/**
 * The feed's reply groups with those left out whose newest reply is the one a build in the feed was posted with: the build's card
 * says both. `answers` is the reply each build came with, by build id.
 */
export function withoutAnswerReplies<P extends PostFeedEntry>(items: readonly HomeFeedRow[], entries: readonly P[], answers: ReadonlyMap<string, { replyId: string }>): P[] {
  const events = [
    ...items.map((item) => ({ id: item.key, groupId: answers.get(item.build.id)?.replyId ?? null, entry: null as P | null })),
    ...entries.map((entry) => ({ id: entry.key, groupId: entry.kind === "reply_group" ? entry.reply.id : null, entry: entry as P | null })),
  ];
  // The build comes first, so it leads its group; a reply group on its own leads itself.
  return groupEvents(events).flatMap((group) => (group.lead.entry ? [group.lead.entry] : []));
}

/* ── "since you looked" ── */

/** localStorage key: when this browser last loaded Home, in epoch milliseconds. */
export const HOME_SEEN_KEY = "bg-home-seen";

export function readHomeSeen(): number | null {
  try {
    const raw = window.localStorage.getItem(HOME_SEEN_KEY);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeHomeSeen(at: number): void {
  try {
    window.localStorage.setItem(HOME_SEEN_KEY, String(at));
  } catch {
    /* private window: the count is a nicety */
  }
}

/** Prompt 29a: what the phone's pull to refresh announces when it ends: the count of new posts that fed the pill, or that nothing is new. */
export const refreshedLine = (count: number): string => (count > 0 ? `${count} new since you looked` : "You\u2019re up to date");
