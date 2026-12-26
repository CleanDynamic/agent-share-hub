// RP-04: OpenBuilds' own lists leave reposts out. A repost is a post in no space; it belongs in Following, Everyone and on a profile.
//
// The column that says so, `openbuild_posts.is_repost`, comes with RP-02's migrations. Until it is there nothing is a repost, so a read
// refused for that column is run again without it, and the answer is remembered (`learnReposts`).

import { isMissingColumn } from "@/lib/openbuilds/postColumns";
import { learnReposts, repostsKnown } from "./live";

type Leave = <Q extends { eq: (column: "is_repost", value: boolean) => unknown }>(query: Q) => Q;

const leaveOut: Leave = (query) => query.eq("is_repost", false) as typeof query;
const asItIs: Leave = (query) => query;

/** Run a list's read. `run` puts its query, before it is ordered, through what it is given. */
export async function withoutReposts<T extends { error: unknown }>(run: (leave: Leave) => PromiseLike<T>): Promise<T> {
  if (repostsKnown() === false) return run(asItIs);
  const first = await run(leaveOut);
  if (!first.error || !isMissingColumn(first.error)) return first;
  const second = await run(asItIs);
  // Another column can be the missing one: only an answer without this one says it was this.
  if (!second.error) learnReposts(false);
  return second;
}
