/* RP-06 Part 3: one more post on the reader's own thread. It is on the page at once, marked Checking, and goes back in the box with the
   words that say why when it can't be posted. Trying again with the same `clientId` never posts twice. */

import type { QueryClient } from "@tanstack/react-query";

import { whyNot } from "@/components/reposts/repostWrites";
import { cantCopyLine } from "@/lib/openbuilds/copyKept";
import { resolveMentionIds } from "@/lib/openbuilds";
import type { PostThread } from "@/lib/openbuilds/types";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { MAX_THREAD_POSTS } from "@/lib/reposts/types";
import { addToThread } from "@/lib/reposts/writes";

import { postExtrasKey, postPageKey } from "./postModel";
import type { Sender } from "./sendPost";
import { pendingReply, type ReplyDraft } from "./sendReply";

/** The thread with this post at its end. */
export const withLater = (thread: PostThread, post: PostThread): PostThread => ({ ...thread, later: [...(thread.later ?? []), post] });

export interface AddPostOptions {
  qc: QueryClient;
  first: string;
  clientId: string;
  draft: ReplyDraft;
  sender: Sender;
}

export async function addPost({ qc, first, clientId, draft, sender }: AddPostOptions): Promise<{ id: string } | { refused: string }> {
  const key = postPageKey(first);
  const before = qc.getQueryData<PostThread | null>(key);
  if (before) qc.setQueryData(key, withLater(before, { ...pendingReply(draft, first, first, sender), threadPosition: MAX_THREAD_POSTS }));
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: key }), qc.invalidateQueries({ queryKey: postExtrasKey(first, sender.id) })]);
  try {
    const id = await addToThread(first, { clientId, body: draft.body.trim(), mentionIds: await resolveMentionIds(draft.body), attachments: draft.attachments.map((piece) => piece.input) });
    void refresh();
    // Its place in any feed stays where it was; the card there has one more post in it.
    void qc.invalidateQueries({ queryKey: ["openbuilds", "readFeedTopics"], refetchType: "none" });
    return { id };
  } catch (error) {
    qc.setQueryData(key, before);
    const words = cantCopyLine(error) ?? whyNot(error);
    return { refused: words === REPOST_COPY.failed ? REPOST_COPY.thread.addFailed : words };
  }
}
