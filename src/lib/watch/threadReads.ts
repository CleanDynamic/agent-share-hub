/* CN-00 Part 4 (H15): one read point per thread, shared by every page.

   `thread_reads (user_id, thread_key, read_at)` comes from supabase/migrations/20270102120000_cn00_relations_reads_watches.sql (written,
   not applied). The key is the thread's address: a build's `#comments`, or a step's, session's or part's. A post's thread keeps the
   read point CM-09 gave it, `post_follows.last_read_at` (`markPostRead`), so opening a post and opening a build's comments each move
   one point, and every page reads the same one.

   Opening a thread sets its read point; scrolling past a card marks nothing read (Decision 8). Until the migration is applied the
   reads answer "no read point" and the writes do nothing. */

import { storedAddress } from "@/lib/relations/relations";
import { currentUserId, db } from "@/lib/social/types";

export interface ThreadItem {
  /** When it was said, ISO. */
  at: string;
  /** Said by the reader: never unseen. */
  mine?: boolean;
}

/**
 * How many items of a thread the reader has not seen: those after the read point, not their own. With no read point, every item
 * that is not theirs.
 */
export function unseenCount(thread: { items: readonly ThreadItem[] }, readAt: string | null | undefined): number {
  const since = readAt ? Date.parse(readAt) : Number.NEGATIVE_INFINITY;
  return thread.items.filter((item) => !item.mine && Date.parse(item.at) > since).length;
}

/** The key a thread's read point is kept under: its address, in the one spelling the database writes. */
export const threadKey = (address: string): string => storedAddress(address);

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);
const isMissing = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_CODES.has(code);
};

/** null: not known yet. */
let readsLive: boolean | null = null;

/** CN-03: whether the table is known to be there (true), known to be missing (false), or not known yet (null). */
export const threadReadsLive = (): boolean | null => readsLive;

/** For tests: forget what was learned. */
export const forgetThreadReads = (): void => {
  readsLive = null;
};

/** The most threads read in one request. */
export const THREAD_READS_LIMIT = 200;

/** The reader's read points for these threads, by key. Signed out, before the migration, or none: an empty map. */
export async function readThreadReads(addresses: readonly string[]): Promise<Map<string, string>> {
  const keys = [...new Set(addresses.map(threadKey))].slice(0, THREAD_READS_LIMIT);
  if (keys.length === 0 || readsLive === false) return new Map();
  const me = await currentUserId();
  if (!me) return new Map();
  const response = await db.from("thread_reads").select("thread_key, read_at").eq("user_id", me).in("thread_key", keys).limit(keys.length);
  if (response.error) {
    if (isMissing(response.error)) {
      readsLive = false;
      return new Map();
    }
    throw new Error(`readThreadReads: ${(response.error as { message?: string }).message ?? "the read failed"}`);
  }
  readsLive = true;
  return new Map(((response.data ?? []) as { thread_key: string; read_at: string }[]).map((row) => [row.thread_key, row.read_at]));
}

/** The reader opened a thread: its read point moves to `at`. Signed out or before the migration: nothing. */
export async function markThreadRead(address: string, at: string = new Date().toISOString()): Promise<void> {
  if (readsLive === false) return;
  const me = await currentUserId();
  if (!me) return;
  const response = await db.from("thread_reads").upsert({ user_id: me, thread_key: threadKey(address), read_at: at }, { onConflict: "user_id,thread_key" });
  if (response.error) {
    if (isMissing(response.error)) {
      readsLive = false;
      return;
    }
    throw new Error(`markThreadRead: ${(response.error as { message?: string }).message ?? "the write failed"}`);
  }
  readsLive = true;
}
