/* UX-07 Part 1: the feed's topics and reply groups as Home draws them. Pure: the feed's rows and what `readFeedTopics` read, in;
   the items `HomeView` draws, out.

   A TOPIC is a `PostCard`, drawn from the feed row the moment the feed answers and filled in (spaces, tags, attachments) when the
   second read lands. A REPLY GROUP is every reply under one topic as one item: the topic's head and heading, `3 new replies`, and the
   newest reply in the post page's reply anatomy, all leading to the topic at that reply. */

import { replyHref, repliesWords, toCardData, topicHref, type PostCardData } from "@/components/post/postCardModel";
import type { PostFeedEntry, PostFeedPerson, ReplyGroupFeedItem } from "@/lib/feed/getBuildFeed";
import { requestUnder } from "@/lib/reposts/chain";
import type { Reposters } from "@/lib/reposts/line";
import type { RepostAction } from "@/lib/reposts/live";
import { feedItemOf, type SendingRepost } from "@/lib/reposts/sending";
import type { RepostCard, RepostTarget } from "@/lib/reposts/types";
import { NO_CARD_WORK } from "@/lib/openbuilds/cardWork";
import type { FeedTopics } from "@/lib/openbuilds/feedTopics";
import type { Post, PostAuthor, PostThread } from "@/lib/openbuilds/types";
import { shortAge } from "@/lib/social/time";
import { replyItem, type ReplyItem } from "@/pages/site/openbuilds/postModel";

export interface HomeTopicPost {
  kind: "topic";
  key: string;
  at: string;
  postId: string;
  card: PostCardData;
  likes: number;
  liked: boolean;
  replies: number;
  /** RP-03: Repost, and who has, over the card. */
  repost?: RepostAction;
  reposted?: Reposters;
  /** CN-05 H6: why the card is here. A topic in a space already says the space, so it has none. */
  reason?: string | null;
}

export interface HomeReplyGroup {
  kind: "reply_group";
  key: string;
  at: string;
  postId: string;
  /** The topic at the newest reply. */
  to: string;
  topic: { author: PostCardData["author"]; age: string; heading: string };
  /** CN-05 H6: the topic's space, or why the card is here. */
  reason?: string | null;
  /** "3 new replies", or "3 replies" when nothing is new to the reader. */
  count: string;
  reply: ReplyItem;
}

export type HomePostItem = HomeTopicPost | HomeReplyGroup;

const author = (person: PostFeedPerson): PostAuthor => ({ id: person.id, handle: person.handle, name: person.name, avatarUrl: person.avatarUrl });

/** A post as far as the feed row tells it: no spaces, tags or attachments until the second read brings them. */
export function postOfRow(entry: PostFeedEntry): Post {
  const root = entry.kind === "post" ? { author: entry.author, body: entry.body, createdAt: entry.postedAt ?? entry.at, replyCount: entry.replyCount } : entry.root;
  return {
    id: entry.postId,
    authorId: root.author.id,
    parentId: null,
    rootId: entry.postId,
    body: root.body,
    aboutBuildId: null,
    aboutNodeId: null,
    kind: null,
    title: null,
    stillOpen: entry.kind === "post" ? entry.stillOpen : false,
    tags: [],
    pinnedBy: null,
    pinnedAt: null,
    hiddenBy: null,
    hiddenReason: null,
    likeCount: 0,
    createdAt: root.createdAt,
    updatedAt: root.createdAt,
    author: author(root.author),
    attachments: [],
    spaces: [],
    replyCount: root.replyCount,
  };
}

/** The newest reply as the feed row tells it, until the second read brings its attachments. */
function replyOfRow(entry: ReplyGroupFeedItem): PostThread {
  return {
    ...postOfRow(entry),
    id: entry.reply.id,
    authorId: entry.reply.author.id,
    parentId: entry.postId,
    rootId: entry.postId,
    body: entry.reply.body,
    stillOpen: false,
    createdAt: entry.reply.at,
    updatedAt: entry.reply.at,
    author: author(entry.reply.author),
    replyCount: 0,
    replies: [],
  };
}

/** "3 new replies" when the reader has new ones, else every reply the topic has. */
export function replyGroupCount(entry: ReplyGroupFeedItem, newReplies: Readonly<Record<string, number>>): string {
  const fresh = entry.newReplyCount ?? newReplies[entry.postId] ?? 0;
  if (fresh > 0) return `${fresh} new ${fresh === 1 ? "reply" : "replies"}`;
  return repliesWords(Math.max(1, entry.root.replyCount));
}

/** One topic or reply group as Home draws it. `sent` is what is under the reader's own reposts of this visit (RP-04), until the read has it. */
export function homePostItemOf(entry: PostFeedEntry, read: FeedTopics | undefined, now: number, reason?: (authorId: string, space: string | null) => string | null, repost?: (target: RepostTarget) => RepostAction | undefined, sent?: ReadonlyMap<string, RepostCard>): HomePostItem {
  const work = read?.extras.work ?? NO_CARD_WORK;
  const signed = read?.extras.signed ?? new Map<string, string>();
  const root = read?.posts.get(entry.postId) ?? postOfRow(entry);
  // The feed row's reply count is exact and newer than nothing: it wins over the post read's.
  const topic: Post = { ...root, replyCount: entry.kind === "post" ? entry.replyCount : entry.root.replyCount };
  const card = toCardData(topic, { work, signed, digests: read?.extras.digests ?? new Map(), labelled: read?.extras.labelled, threads: read?.extras.threads, reposts: read?.posts.has(entry.postId) ? read.extras.reposts : sent, now, hrefOf: (post) => (post.parentId ? replyHref(post.rootId, post.id) : topicHref(post.id)) });

  if (entry.kind === "post") {
    return { kind: "topic", key: entry.key, at: entry.at, postId: entry.postId, card, likes: topic.likeCount, liked: read?.liked.has(topic.id) ?? false, replies: requestUnder(card.repost?.under)?.replyCount ?? topic.replyCount, repost: topic.hiddenBy ? undefined : repost?.({ kind: "post", postId: entry.postId }), reposted: entry.reposted, reason: card.spaces.length === 0 && !entry.reposted ? (reason?.(topic.authorId, null) ?? null) : null };
  }

  const read_ = read?.posts.get(entry.reply.id);
  const reply: PostThread = read_ ? { ...read_, replies: [] } : replyOfRow(entry);
  return {
    kind: "reply_group",
    key: entry.key,
    at: entry.at,
    postId: entry.postId,
    to: replyHref(entry.postId, entry.reply.id),
    topic: { author: card.author, age: shortAge(entry.root.createdAt, now), heading: card.heading },
    reason: reason?.(entry.reply.author.id, card.spaces[0]?.name ?? null) ?? null,
    count: replyGroupCount(entry, read?.newReplies ?? {}),
    reply: replyItem(reply, 0, { work, signed, liked: read?.liked ?? new Set(), now, stepLabels: new Map(), handleOf: () => null, canPin: false, canHide: false }),
  };
}

/** RP-04: the reader's own repost with words while the check runs: their card, marked Checking, with no row to press. */
export function checkingItemOf(repost: SendingRepost, now: number): HomeTopicPost {
  const card = toCardData(postOfRow(feedItemOf(repost)), { work: NO_CARD_WORK, signed: new Map(), digests: new Map(), reposts: new Map([[repost.id, repost.under]]), now, hrefOf: () => "", strip: false });
  return { kind: "topic", key: `sending:${repost.clientId}`, at: repost.at, postId: repost.id, card, likes: 0, liked: false, replies: 0, reason: null };
}

/** The ids the second read asks for: the topics, and each group's newest reply. */
export function feedTopicIds(entries: readonly PostFeedEntry[]): { topics: string[]; replies: string[] } {
  return {
    topics: [...new Set(entries.map((entry) => entry.postId))],
    replies: [...new Set(entries.flatMap((entry) => (entry.kind === "reply_group" ? [entry.reply.id] : [])))],
  };
}
