// CN-06 H9: a space's Work: everything attached in its topics and their replies, and nothing else its members made.
//
// `piece_relations` holds the same links (discussed_in, answers), but it is read by build and names no space, so this reads the
// attachments themselves: the space's topics, then the posts and replies of those topics that attach a piece, then the cards' extras.

import { plainWords } from "@/lib/references/references";

import { readCardExtras, readReplyDigests, type CardExtras } from "./cardWork";
import { headingOf } from "./kinds";
import { attachmentsEmbed, readPostsWith } from "./postColumns";
import { AUTHOR_EMBED, db, postLayerError, toPost, type Post, type PostRow } from "./types";
import { WORK_OF_POST } from "./workOfPost";

/** The space's newest topics whose work is listed, and the newest posts and replies read from them. */
export const WORK_TOPICS = 100;
export const WORK_POSTS = 60;

export interface SpaceWork {
  topics: Map<string, { heading: string; replies: number }>;
  posts: Post[];
  extras: CardExtras;
}

/** Newest first. Hidden topics, posts and replies are left out. A space with nothing attached answers no posts. */
export async function listSpaceWork(spaceId: string): Promise<SpaceWork> {
  const roots = await readPostsWith((columns) =>
    db.from("openbuild_posts").select(`${columns}, post_spaces!inner(space_id)`).is("parent_id", null).is("hidden_by", null).eq("post_spaces.space_id", spaceId).order("created_at", { ascending: false }).limit(WORK_TOPICS),
  );
  if (roots.error) throw postLayerError("listSpaceWork", roots);
  const topics = new Map(((roots.data ?? []) as unknown as PostRow[]).map((row) => [row.id, { heading: plainWords(headingOf(row)), replies: row.reply_count ?? 0 }] as const));
  if (topics.size === 0) return { topics, posts: [], extras: await readCardExtras([]) };

  const found = await readPostsWith((columns) =>
    db
      .from("openbuild_posts")
      .select(`${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns).replace(`${WORK_OF_POST}(`, `${WORK_OF_POST}!inner(`)}`)
      .in("root_id", [...topics.keys()])
      .is("hidden_by", null)
      .neq("attachments.kind", "media")
      .order("created_at", { ascending: false })
      .limit(WORK_POSTS),
  );
  if (found.error) throw postLayerError("listSpaceWork", found);
  const posts = ((found.data ?? []) as unknown as PostRow[]).map(toPost);
  // The strip counts the topic's replies, whichever post the piece stands on.
  const busy = [...new Set(posts.map((post) => post.rootId))].filter((id) => (topics.get(id)?.replies ?? 0) > 0);
  const [extras, digests] = await Promise.all([readCardExtras(posts.map((post) => ({ ...post, replyCount: 0 }))), readReplyDigests(busy)]);
  return { topics, posts, extras: { ...extras, digests } };
}
