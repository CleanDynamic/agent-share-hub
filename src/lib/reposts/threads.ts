// RP-06: a thread is a repost whose writer went on. Its later posts are children of the first with a `thread_position` of 2 to 10, by the
// same person, and none of them is a reply (design/reference/reposts/README.md, Decision 14).
//
// The number a reader sees is counted from the posts that stand. The database closes its numbers up when a post is deleted, but one kept for
// other people's replies keeps its place there too.

import { attachmentsEmbed, carriesThread, readPostsWith } from "@/lib/openbuilds/postColumns";
import { AUTHOR_EMBED, db, postLayerError, toPost, type Post, type PostRow } from "@/lib/openbuilds/types";
import { MAX_THREAD_POSTS } from "./types";

/** The later posts of these threads, by the thread's first post, in order. One request; none before the columns are there. */
export async function readThreads(rootIds: readonly string[]): Promise<Map<string, Post[]>> {
  const out = new Map<string, Post[]>();
  if (rootIds.length === 0) return out;
  const answer = await readPostsWith((columns) =>
    carriesThread(columns)
      ? db
          .from("openbuild_posts")
          .select(`${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}`)
          .in("root_id", [...rootIds])
          .not("thread_position", "is", null)
          .is("hidden_by", null)
          .order("thread_position", { ascending: true })
          .limit(rootIds.length * (MAX_THREAD_POSTS - 1))
      : Promise.resolve({ data: [], error: null, status: 200 }),
  );
  if (answer.error) throw postLayerError("readThreads", answer);
  for (const post of ((answer.data ?? []) as unknown as PostRow[]).map(toPost)) out.set(post.rootId, [...(out.get(post.rootId) ?? []), post]);
  return out;
}

/** The posts of a thread that stand, the first of them the thread's first: what "Post 2 of 3" counts. */
export const standing = <P extends Pick<Post, "deletedAt">>(later: readonly P[]): P[] => later.filter((post) => !post.deletedAt);

/** UX-07 P5: a reply's element id on the post's page, the address's `#reply-<id>` (replyHref). A thread's later post has one the same way. */
export const replyAnchor = (postId: string): string => `reply-${postId}`;

export interface ThreadPlace {
  n: number;
  of: number;
}

/** Where a later post is among the posts that stand, or null when it isn't one of them, or is the only one left. */
export function placeIn(later: readonly Pick<Post, "id" | "deletedAt">[] | undefined, postId: string): ThreadPlace | null {
  const posts = standing(later ?? []);
  const at = posts.findIndex((post) => post.id === postId);
  return at < 0 ? null : { n: at + 2, of: posts.length + 1 };
}
