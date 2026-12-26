// RP-08: a comment that carries the writer's own builds, sessions and steps, written with them in one transaction by `add_build_comment`
// (supabase/migrations/20270115120300_rp02_comment_work.sql). The database refuses anyone else's work, and a draft's piece without its copy.
//
// A draft's piece goes as a copy, made here as a post's is (attach.ts). What is copied out of a draft is checked for keys before anything is
// written, with the words it goes with (CM-02). The words are never in an error or a report.

import { reportError } from "@/lib/errors/report";
import { attachedWork } from "@/lib/openbuilds/attach";
import { cantCopyLine } from "@/lib/openbuilds/copyKept";
import { PostCheckError, checkBeforeSending } from "@/lib/openbuilds/postCheck";
import type { WorkInput } from "@/lib/reposts/ownWork";

import { getComment, learnNoCommentOwnWork, missingFunction, tidyBody, type AddCommentInput } from "./comments";
import { CommentRefusal } from "./postComment";
import { currentUserId, db, signedOutError, socialError, type BuildComment } from "./types";

const OPERATION = "addComment";

/** The check's lines and a piece's own words are the writer's to read. What was found is never in a report, only that something was. */
function refusalOf(error: unknown): unknown {
  if (error instanceof PostCheckError) {
    reportError(new Error(error.unfinished ? "comment check unfinished" : "comment check found something"), { source: "openbuilds", context: "checkPost" });
    return new CommentRefusal(error.lines.join("\n"));
  }
  const words = cantCopyLine(error);
  return words ? new CommentRefusal(words) : error;
}

/** Answers the comment as it is stored, or null when it is in but couldn't be read back. */
export async function addCommentWithOwnWork(input: AddCommentInput, own: readonly WorkInput[]): Promise<BuildComment | null> {
  const ids = { buildId: input.buildId, nodeId: input.nodeId ?? null, parentId: input.parentId ?? null };
  const body = tidyBody(OPERATION, input.body, { buildId: input.buildId }, true);
  if (!(await currentUserId())) throw signedOutError(OPERATION, ids);

  let pieces: Record<string, unknown>[];
  try {
    pieces = (await Promise.all(own.map((piece) => attachedWork(piece)))).map((piece) => piece.payload);
    if (pieces.some((piece) => piece.snapshot)) await checkBeforeSending(OPERATION, "comment", body, pieces);
  } catch (error) {
    throw refusalOf(error);
  }

  const answer = await db.rpc("add_build_comment", {
    p: { build_id: input.buildId, parent_id: input.parentId ?? null, node_id: input.nodeId ?? null, session_key: input.sessionKey ?? null, part_key: input.partKey ?? null, body, pieces },
  });
  if (answer.error) {
    if (missingFunction(answer.error, answer.status)) learnNoCommentOwnWork();
    // The table's own refusals are plain words ("You can attach only your own work."); any other keeps its code and nothing else.
    const { code, message } = answer.error as { code?: unknown; message?: unknown };
    if (code === "P0001" && typeof message === "string") throw new CommentRefusal(message);
    throw socialError(OPERATION, answer, ids);
  }
  return getComment(answer.data as string).catch(() => null);
}
