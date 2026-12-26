// RP-03: one post by its id, for the window that passes it on.

import { readPostsWith } from "@/lib/openbuilds/postColumns";
import { ATTACHMENTS_EMBED, AUTHOR_EMBED, SPACES_EMBED, db, postLayerError, toPost, type Post, type PostRow } from "@/lib/openbuilds/types";

/** The post, or null when there is none the reader may read. Its replies are not read. */
export async function readPostAlone(id: string): Promise<Post | null> {
  const answer = await readPostsWith((columns) => db.from("openbuild_posts").select(`${columns}, ${AUTHOR_EMBED}, ${ATTACHMENTS_EMBED}, ${SPACES_EMBED}`).eq("id", id).limit(1).maybeSingle());
  if (answer.error) throw postLayerError("readPostAlone", answer);
  return answer.data ? toPost(answer.data as unknown as PostRow) : null;
}
