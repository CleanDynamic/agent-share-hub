// RP-04: OpenBuilds' own lists leave reposts out. A repost is a post in no space; it belongs in Following, Everyone and on a profile.
//
// The column that says so, `openbuild_posts.is_repost`, comes with RP-02's migrations. Until it is there nothing is a repost, so a read
// refused for that column is run again without it, and the answer is remembered (`learnReposts`).

import { isMissingColumn } from "@/lib/openbuilds/postColumns";
import { learnReposts, repostsKnown } from "./live";

// RP-06: a thread's later posts are children of its first (`parent_id`), written by the same person. They aren't replies, so every read of
// replies leaves them out by `thread_position`, which comes with the same migrations.

/** Run a read that uses one of the columns. `run` is told whether to. */
async function withColumn<T extends { error: unknown }>(run: (there: boolean) => PromiseLike<T>): Promise<T> {
  if (repostsKnown() === false) return run(false);
  const first = await run(true);
  if (!first.error || !isMissingColumn(first.error)) return first;
  const second = await run(false);
  // Another column can be the missing one: only an answer without this one says it was this.
  if (!second.error) learnReposts(false);
  return second;
}

type Leave = <Q extends { eq: (column: "is_repost", value: boolean) => unknown }>(query: Q) => Q;
const leaveOut: Leave = (query) => query.eq("is_repost", false) as typeof query;
const asItIs: Leave = (query) => query;

/** Run a list's read. `run` puts its query, before it is ordered, through what it is given. */
export const withoutReposts = <T extends { error: unknown }>(run: (leave: Leave) => PromiseLike<T>): Promise<T> => withColumn((there) => run(there ? leaveOut : asItIs));

type Only = <Q extends { is: (column: string, value: null) => unknown }>(query: Q) => Q;

/** The same for a read of replies: a thread's later posts are left out. `path` is the column, where the posts are inside the row that is read. */
export const onlyReplies = <T extends { error: unknown }>(run: (only: Only) => PromiseLike<T>, path = "thread_position"): Promise<T> =>
  withColumn((there) => run(((query) => (there ? query.is(path, null) : query)) as Only));

/** A read of a few columns that says "post" or "reply" by them: `extra` is the place in a thread, or nothing. */
export const withPosition = <T extends { error: unknown }>(run: (extra: string) => PromiseLike<T>): Promise<T> => withColumn((there) => run(there ? ", thread_position" : ""));

/** Whether a row is a reply: a thread's later post is not. */
export const isReplyRow = (row: { parent_id: string | null; thread_position?: number | null }): boolean => row.parent_id !== null && !row.thread_position;
