/* CN-05 H3: the builds posted in answer to a topic, so Home draws the build and the reply that carries it as one card.

   Which reply is the same act: the rule the CN-00 trigger writes `group_id` by (`cn_group_post_with_build`): the build's own maker
   replied with it within ten minutes of posting it. It is worked out from the rows, so it holds before that migration is applied and
   agrees with it after. A build shared in a reply days later is a second act, and keeps its own card. */

import { headingOfRow } from "@/lib/openbuilds/buildReply";
import { readTitleWith } from "@/lib/openbuilds/postColumns";
import { db, postLayerError, unique } from "@/lib/openbuilds/types";
import { POST_OF_WORK } from "@/lib/openbuilds/workOfPost";
import { onlyReplies } from "@/lib/reposts/leaveOut";

/** How long after posting a build its reply still belongs to the same act. */
export const ONE_ACT_MS = 10 * 60_000;

/** The most builds asked about in one read: a feed page holds at most 50. */
const ANSWERS_MAX = 100;

export interface FeedAnswer {
  rootId: string;
  replyId: string;
  /** The topic's heading. */
  topic: string;
  /** The topic's first space, or null. */
  space: string | null;
}

export interface AnswerRow {
  build_id: string;
  post: {
    id: string;
    root_id: string;
    author_id: string;
    created_at: string;
    root: { title?: string | null; body?: string | null; hidden_by?: string | null; post_spaces?: { space: { name: string } | null }[] } | null;
  } | null;
}

/** PURE: each build's answer. `builds` says who made each and when it was posted. */
export function answersOf(rows: readonly AnswerRow[], builds: readonly { id: string; makerId: string; at: string }[]): Map<string, FeedAnswer> {
  const byId = new Map(builds.map((build) => [build.id, build]));
  const out = new Map<string, FeedAnswer>();
  for (const row of [...rows].sort((a, b) => (a.post?.created_at ?? "").localeCompare(b.post?.created_at ?? ""))) {
    const build = byId.get(row.build_id);
    if (!build || !row.post?.root || row.post.root.hidden_by || out.has(row.build_id) || row.post.author_id !== build.makerId) continue;
    const after = Date.parse(row.post.created_at) - Date.parse(build.at);
    if (!(after >= 0 && after <= ONE_ACT_MS)) continue;
    out.set(row.build_id, { rootId: row.post.root_id, replyId: row.post.id, topic: headingOfRow(row.post.root), space: row.post.root.post_spaces?.[0]?.space?.name ?? null });
  }
  return out;
}

/** The feed's builds that were posted as an answer, by build id. One request. */
export async function readFeedAnswers(builds: readonly { id: string; makerId: string; at: string }[]): Promise<Map<string, FeedAnswer>> {
  const ids = unique(builds.map((build) => build.id)).slice(0, ANSWERS_MAX);
  if (ids.length === 0) return new Map();
  const response = await readTitleWith((extra) =>
    onlyReplies(
      (only) =>
        only(
          db
            .from("post_attachments")
            .select(`build_id, post:${POST_OF_WORK}!inner(id, root_id, parent_id, author_id, created_at, hidden_by, root:root_id(body, hidden_by${extra}, post_spaces(space:spaces(name))))`)
            .eq("kind", "build")
            .in("build_id", ids)
            .not("post.parent_id", "is", null),
        )
          .is("post.hidden_by", null)
          .limit(200),
      "post.thread_position",
    ),
  );
  if (response.error) throw postLayerError("readFeedAnswers", response);
  return answersOf((response.data ?? []) as unknown as AnswerRow[], builds);
}
