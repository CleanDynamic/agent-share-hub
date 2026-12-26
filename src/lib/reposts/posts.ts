// RP-03: one post by its id, for the window that passes it on. RP-04: with what is under its words, so its repost stores the right thing.

import { attachmentsEmbed, readPostsWith } from "@/lib/openbuilds/postColumns";
import { AUTHOR_EMBED, SPACES_EMBED, db, postLayerError, toPost, type Post, type PostRow } from "@/lib/openbuilds/types";

import type { PressedPost } from "./chain";
import { readRepostCards } from "./reads";
import { readThreads } from "./threads";

/** The post, or null when there is none the reader may read. Its replies are not read. */
export async function readPostAlone(id: string): Promise<Post | null> {
  const answer = await readPostsWith((columns) => db.from("openbuild_posts").select(`${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}, ${SPACES_EMBED}`).eq("id", id).limit(1).maybeSingle());
  if (answer.error) throw postLayerError("readPostAlone", answer);
  return answer.data ? toPost(answer.data as unknown as PostRow) : null;
}

export interface Pressed extends PressedPost {
  post: Post;
  /** RP-06: the later posts of its thread, whether it is the first of them or one of them. */
  thread: Post[];
}

/** The post that was pressed and what is under it, started together. */
export async function readPressed(id: string): Promise<Pressed | null> {
  const [post, cards] = await Promise.all([readPostAlone(id), readRepostCards([id])]);
  if (!post) return null;
  const card = cards?.get(id) ?? null;
  const thread = post.isRepost || post.threadPosition ? ((await readThreads([post.rootId])).get(post.rootId) ?? []) : [];
  const author = post.author ?? { id: post.authorId, handle: null, name: null, avatarUrl: null };
  return {
    post,
    thread,
    card: card?.original || post.threadPosition ? card : null,
    words: { state: "ok", id: post.id, rootId: post.rootId, title: post.title, kind: post.kind, body: post.body, createdAt: post.createdAt, replyCount: post.replyCount, isRepost: Boolean(card?.original), author },
  };
}
