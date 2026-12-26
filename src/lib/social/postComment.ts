// RP-08: a comment on its way from its box. Words alone go as they always did (`addComment`); with the writer's own work the rest is
// fetched as it is needed (commentOwnWork.ts), so a page of comments doesn't carry it.

import type { WorkInput } from "@/lib/reposts/ownWork";

import { addComment, type AddCommentInput, type BuildComment } from ".";

/** Why a comment with work wasn't posted, in words for its writer: one line for each thing. Anything else is a failure of ours. */
export class CommentRefusal extends Error {
  constructor(words: string) {
    super(words);
    this.name = "CommentRefusal";
  }
}

/** Post it. Null when it is in but couldn't be read back: the caller reads the conversation again. */
export async function postComment(input: AddCommentInput, own: readonly WorkInput[]): Promise<BuildComment | null> {
  if (own.length === 0) return addComment(input);
  const { addCommentWithOwnWork } = await import("./commentOwnWork");
  return addCommentWithOwnWork(input, own);
}
