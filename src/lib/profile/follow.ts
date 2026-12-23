// Follow and unfollow a maker, from their profile (UI-P34a).
//
// THE SAME TWO WRITES THE PROFILE PAGE ALWAYS MADE — an insert into and a delete
// from `follows` — moved out of the page so that no component calls Supabase
// (RULES §3). The page keeps the optimistic count and the toast; these only
// write, and throw an error that carries identifiers and nothing the database
// said.

import { timeoutCause } from "@/lib/query/readLimit";
import { supabase } from "@/integrations/supabase/client";

/** The failure of a follow write: identifiers, a code and a status. */
export class FollowError extends Error {
  readonly operation: string;
  readonly userId: string;
  /** The Postgres or PostgREST code, e.g. "42501"; read by isPermissionError. */
  readonly code: string | null;
  /** The HTTP status; read by isPermissionError. */
  readonly status: number | null;

  constructor(operation: string, userId: string, code: string | null, status: number | null) {
    super(`${operation} failed (user ${userId})`);
    this.name = "FollowError";
    this.operation = operation;
    this.userId = userId;
    this.code = code;
    this.status = status;
  }
}

function failure(operation: string, userId: string, response: { error: unknown; status?: number }) {
  const { code } = (response.error ?? {}) as { code?: unknown };
  // A read the time limit cut keeps a clean marker as its cause, so it is still known as one (lib/query/readLimit.ts).
  return Object.assign(
    new FollowError(operation, userId, typeof code === "string" && code ? code : null, typeof response.status === "number" && response.status > 0 ? response.status : null),
    timeoutCause(response.error),
  );
}

/** `followerId` follows `makerId`. */
export async function followMaker(followerId: string, makerId: string): Promise<void> {
  const response = await supabase
    .from("follows")
    .insert({ follower_id: followerId, following_id: makerId } as never);
  if (response.error) throw failure("followMaker", followerId, response);
}

/** `followerId` stops following `makerId`. */
export async function unfollowMaker(followerId: string, makerId: string): Promise<void> {
  const response = await supabase.from("follows").delete().eq("follower_id", followerId).eq("following_id", makerId);
  if (response.error) throw failure("unfollowMaker", followerId, response);
}

/** Whether `followerId` follows `makerId`. One row at most is asked for. */
export async function isFollowingMaker(followerId: string, makerId: string): Promise<boolean> {
  const response = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", followerId)
    .eq("following_id", makerId)
    .limit(1);
  if (response.error) throw failure("isFollowingMaker", followerId, response);
  return (response.data ?? []).length > 0;
}

/** CN-05: the people among `userIds` that `followerId` follows. One request; none for no ids. */
export async function followedAmong(followerId: string, userIds: readonly string[]): Promise<Set<string>> {
  const ids = [...new Set(userIds)].filter((id) => id && id !== followerId).slice(0, 200);
  if (ids.length === 0) return new Set();
  const response = await supabase.from("follows").select("following_id").eq("follower_id", followerId).in("following_id", ids).limit(ids.length);
  if (response.error) throw failure("followedAmong", followerId, response);
  return new Set(((response.data ?? []) as { following_id: string }[]).map((row) => row.following_id));
}
