/* CN-03 H15: the reads behind "<n> new comments". One request for the build's comments on its steps (their ids, steps, authors and
   times only), then one for the reader's read points of those steps' threads (CN-00's `thread_reads`).

   Until CN-00's migration is applied there is no read point, and every comment would read as new: then this answers null, and the
   count row keeps today's "<n> comments". Signed out, it answers null too. */

import { PART_COUNT_LIMIT } from "@/lib/social/comments";
import { currentUserId, db, socialError } from "@/lib/social/types";
import { pieceAddress } from "@/lib/build/addresses";
import { readThreadReads, threadReadsLive } from "@/lib/watch/threadReads";

import { unseenByStep, type StepComment, type Unseen } from "./stepReach";

interface CommentRow {
  id: string;
  node_id: string | null;
  author_id: string | null;
  created_at: string;
  is_hidden: boolean | null;
}

/** Each step's unseen comments, oldest first; null when it cannot be known (signed out, or no read points yet). */
export async function readStepUnseen(buildId: string, slug: string): Promise<Map<string, Unseen[]> | null> {
  const me = await currentUserId();
  if (!me) return null;
  const response = await db.from("build_comments").select("id, node_id, author_id, created_at, is_hidden").eq("build_id", buildId).not("node_id", "is", null).limit(PART_COUNT_LIMIT);
  if (response.error) throw socialError("readStepUnseen", response, { buildId });
  const comments: StepComment[] = ((response.data ?? []) as CommentRow[]).flatMap((row) => (row.node_id && !row.is_hidden ? [{ id: row.id, nodeId: row.node_id, at: row.created_at, authorId: row.author_id }] : []));
  if (comments.length === 0) return new Map();
  const addresses = [...new Set(comments.map((comment) => comment.nodeId))].flatMap((id) => {
    const address = pieceAddress(slug, { kind: "node", id });
    return address ? [address] : [];
  });
  const reads = await readThreadReads(addresses);
  if (threadReadsLive() !== true) return null;
  return unseenByStep(comments, reads, slug, me);
}
