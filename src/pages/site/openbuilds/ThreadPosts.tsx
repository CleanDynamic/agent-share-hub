/* RP-06 Part 3: what the page of a thread has that another post's doesn't: a row under each later post, and the box that adds the next. */

import { useMemo } from "react";

import type { RepostThing } from "@/components/reposts/repostsContext";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import { TopicEngagementRow } from "@/components/social/EngagementRow";
import type { XSize } from "@/components/gallery/xFeed";
import type { Post, PostThread } from "@/lib/openbuilds/types";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { standing } from "@/lib/reposts/threads";
import { MAX_THREAD_POSTS } from "@/lib/reposts/types";

import { useSavedPost } from "./useSavedPost";

/** The row of one later post: it acts on that post alone, and counts its own replies. RP-09: one a moderator hid can't be reposted. */
export function LaterPostRow({ post, size, liked, viewerId, onReply, onLike, onSignIn }: { post: Post; size: XSize; liked: boolean; viewerId: string | null; onReply: () => void; onLike: () => void; onSignIn: () => void }) {
  const things = useMemo<RepostThing[]>(() => [{ target: { kind: "post", postId: post.id } }], [post.id]);
  const repost = useRepostActions(things);
  const save = useSavedPost(post.id, viewerId, onSignIn);
  return <TopicEngagementRow x={size} replies={post.replyCount} onReply={onReply} likes={post.likeCount} liked={liked} onLike={onLike} repost={post.hiddenBy ? undefined : repost(things[0].target)} save={save} />;
}

/** "Ana's thread" while more than one of its posts stands, else "Post". */
export function threadHeading(thread: Pick<PostThread, "author" | "later" | "deletedAt">): string {
  const posts = standing(thread.later ?? []).length + (thread.deletedAt ? 0 : 1);
  const name = (thread.author?.name?.trim() || thread.author?.handle || "").split(/\s+/)[0];
  return posts > 1 ? REPOST_COPY.thread.page(name) : REPOST_COPY.page;
}

/** Whether the reader can add to it: their own repost with words, still there, with fewer than ten posts. */
export const canAddTo = (thread: PostThread | null, viewerId: string | null): boolean =>
  Boolean(thread?.isRepost && viewerId && thread.authorId === viewerId && !thread.deletedAt && !thread.hiddenBy && (thread.later?.length ?? 0) + 1 < MAX_THREAD_POSTS);
