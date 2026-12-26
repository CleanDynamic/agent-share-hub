// RP-02: everything a person does with a repost. The database decides (supabase/migrations/20270115120000 to 20270115120400_rp02_*): what is
// the original and what is an earlier post, whether a thing can be reposted, and what a step's copy holds. These send what was pressed and
// what was written, and nothing about someone else's work but its id.

import { supabase } from "@/integrations/supabase/client";
import { attachmentPayload } from "@/lib/openbuilds/attach";
import { checkBeforeSending } from "@/lib/openbuilds/postCheck";
import { db, PostError, postLayerError, signedOut, unique } from "@/lib/openbuilds/types";
import { currentUserId } from "@/lib/social/types";
import { REPOST_COPY } from "./copy";
import { learnReposts } from "./live";
import { isMissing } from "./reads";
import type { RepostPost, RepostTarget } from "./types";

/** `check-post` reads this many pieces in one call, and a thread is checked in one. */
export const THREAD_WORK_MAX = 20;
/** The code `check_post_attachment` raises when the database holds no copy of the step as it is now. */
const NEEDS_COPY = "BGCPY";

type Answer = { data: unknown; error: unknown; status?: number | null };

function failed(operation: string, answer: Answer, refusal: string): PostError {
  if (isMissing(answer.error)) learnReposts(false);
  return postLayerError(operation, answer, refusal);
}

const targetArgs = (target: RepostTarget) => ({
  kind: target.kind,
  build_id: target.kind === "post" ? null : target.buildId,
  session_key: target.kind === "session" ? target.sessionKey : null,
  node_id: target.kind === "step" ? target.nodeId : null,
  post_id: target.kind === "post" ? target.postId : null,
});

/** Repost it as it is, or take that back. `on` is what the reader wants, so sending it twice does it once. Answers whether it stands. */
export async function toggleRepost(target: RepostTarget, on: boolean): Promise<boolean> {
  if (!(await currentUserId())) throw signedOut("toggleRepost");
  const { kind, build_id, session_key, node_id, post_id } = targetArgs(target);
  const answer = await db.rpc("toggle_repost", { _kind: kind, _build: build_id, _session: session_key, _node: node_id, _post: post_id, _on: on });
  if (answer.error) throw failed("toggleRepost", answer, REPOST_COPY.refused);
  return answer.data === true;
}

/** Each post as the database takes it, every piece in it the writer's own, with a draft's piece as its copy. */
const payloadOf = async (post: RepostPost) => ({
  body: post.body,
  mention_ids: unique(post.mentionIds ?? []),
  attachments: await Promise.all(
    (post.attachments ?? []).map((piece) => attachmentPayload(piece.kind === "build" || piece.kind === "part" || piece.kind === "session" || piece.kind === "step" ? { ...piece, role: "own" } : piece)),
  ),
});

/** One check for keys over everything about to be written: every post's words, and every piece's copy. Nothing is written until it says ok. */
async function check(operation: string, posts: Awaited<ReturnType<typeof payloadOf>>[], fileNames: Readonly<Record<string, string>>): Promise<void> {
  const pieces = posts.flatMap((post) => post.attachments);
  if (pieces.length > THREAD_WORK_MAX) throw new PostError(operation, REPOST_COPY.tooMuchWork);
  await checkBeforeSending(operation, "post", posts.map((post) => post.body).join("\n\n"), pieces, fileNames);
}

/** Ask the edge function for the database's own copy of a posted step. It answers ok and nothing about the step, or why not in fixed words. */
async function copyStep(operation: string, step: string): Promise<void> {
  const answer = await supabase.functions.invoke("copy-step", { method: "POST", body: { step } });
  if (!answer.error) return;
  const context = (answer.error as { context?: Response }).context;
  const said = await (typeof context?.json === "function" ? context.json().catch(() => null) : null);
  const words = (said as { error?: unknown } | null)?.error;
  const known = typeof words === "string" && [404, 413, 429].includes(context?.status ?? 0);
  throw new PostError(operation, known ? words : REPOST_COPY.noCopy, NEEDS_COPY, context?.status ?? null);
}

export interface RepostInput {
  /** Made once when the window opens and kept until it has posted: the same one again answers the same post, and never posts twice. */
  clientId: string;
  /** What was pressed. For a card with words, that post: the database finds what it is about. */
  target: RepostTarget;
  /** The whole thread, first post first, 10 at most. */
  posts: RepostPost[];
  /** A session's step count as the window shows it, so the card can say when it has changed. */
  seenSteps?: number | null;
  /** The names of attached files, by their stored path. */
  fileNames?: Record<string, string>;
}

/**
 * Repost with words, work or a second post: the whole thread in one transaction. Answers the first post's id. A step that has no copy in the
 * database as it is now gets one, and the same request is sent once more.
 */
export async function createRepost(input: RepostInput): Promise<string> {
  const operation = "createRepost";
  if (!(await currentUserId())) throw signedOut(operation);
  const posts = await Promise.all(input.posts.map(payloadOf));
  await check(operation, posts, input.fileNames ?? {});

  const p = { client_id: input.clientId, target: targetArgs(input.target), seen_steps: input.seenSteps ?? null, posts };
  let answer: Answer = await db.rpc("create_repost", { p });
  const error = answer.error as { code?: unknown; details?: unknown } | null;
  if (error?.code === NEEDS_COPY && typeof error.details === "string") {
    await copyStep(operation, error.details);
    answer = await db.rpc("create_repost", { p });
    if ((answer.error as { code?: unknown } | null)?.code === NEEDS_COPY) throw new PostError(operation, REPOST_COPY.noCopy, NEEDS_COPY);
  }
  if (answer.error) throw failed(operation, answer, REPOST_COPY.refused);
  return answer.data as string;
}

/** One more post on your own thread, up to 10. Its place in anyone's feed stays where it was. Answers the new post's id. */
export async function addToThread(first: string, post: RepostPost & { clientId: string; fileNames?: Record<string, string> }): Promise<string> {
  const operation = "addToThread";
  if (!(await currentUserId())) throw signedOut(operation);
  const payload = await payloadOf(post);
  await check(operation, [payload], post.fileNames ?? {});
  const answer = await db.rpc("add_to_thread", { _first: first, p: { client_id: post.clientId, ...payload } });
  if (answer.error) throw failed(operation, answer, REPOST_COPY.notYours);
  return answer.data as string;
}

/** What a delete did: the post is gone, or its words are and its place is kept for other people's replies. */
export type DeletedPost = "deleted" | "kept";

/** Delete a repost with words, and its whole thread with it, or one later post. Other people's replies are never deleted. */
export async function deleteOwnPost(postId: string): Promise<DeletedPost> {
  if (!(await currentUserId())) throw signedOut("deleteOwnPost");
  const answer = await db.rpc("delete_own_post", { _id: postId });
  if (answer.error) throw failed("deleteOwnPost", answer, REPOST_COPY.notYours);
  return answer.data === "kept" ? "kept" : "deleted";
}

/** Take your own work out of someone's post: the words stay, the work and any copy of it go. */
export async function removeMyWork(postId: string, position: number): Promise<void> {
  if (!(await currentUserId())) throw signedOut("removeMyWork");
  const answer = await db.rpc("remove_my_work", { _post: postId, _position: position });
  if (answer.error) throw failed("removeMyWork", answer, REPOST_COPY.notYours);
}
