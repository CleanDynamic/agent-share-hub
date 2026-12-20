/* CN-00 Part 4: the reader's watches, read and written defensively, the way `follows.ts` treats `post_follows`.

   Until supabase/migrations/20270102120000_cn00_relations_reads_watches.sql is applied the table is missing: a read answers no
   watches (and Mute still works through `build_mutes`), a write does nothing. A missing table is never a failure of the page. */

import { buildPath } from "@/lib/build/addresses";
import { storedAddress } from "@/lib/relations/relations";
import { currentUserId, db } from "@/lib/social/types";

import { isWatchLevel, type Watch, type WatchLevel } from "./watches";

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);
const isMissing = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_CODES.has(code);
};

/** null: not known yet. */
let watchesLive: boolean | null = null;

/** Whether the table is known to be there (true), known to be missing (false), or not known yet (null). */
export const watchesTableLive = (): boolean | null => watchesLive;

/** For tests: forget what was learned. */
export const forgetWatches = (): void => {
  watchesLive = null;
};

/** The most watches one build's read returns: the build, its comments and each of its pieces. */
export const WATCHES_LIMIT = 500;

/** The reader's watches on one build and its pieces. */
export async function readWatches(slug: string): Promise<Watch[]> {
  if (!slug || watchesLive === false) return [];
  const me = await currentUserId();
  if (!me) return [];
  const path = buildPath(slug);
  const response = await db.from("watches").select("address, level").eq("user_id", me).or(`address.eq.${path},address.like.${path}#*`).limit(WATCHES_LIMIT);
  if (response.error) {
    if (isMissing(response.error)) {
      watchesLive = false;
      return [];
    }
    throw new Error(`readWatches: ${(response.error as { message?: string }).message ?? "the read failed"}`);
  }
  watchesLive = true;
  return ((response.data ?? []) as { address: string; level: string }[]).flatMap((row) => (isWatchLevel(row.level) ? [{ address: row.address, level: row.level }] : []));
}

/** Set the reader's level at an address. Before the migration: nothing. */
export async function setWatch(address: string, level: WatchLevel): Promise<void> {
  if (watchesLive === false) return;
  const me = await currentUserId();
  if (!me) throw new Error("setWatch: signed out");
  const response = await db.from("watches").upsert({ user_id: me, address: storedAddress(address), level, updated_at: new Date().toISOString() }, { onConflict: "user_id,address" });
  if (response.error) {
    if (isMissing(response.error)) {
      watchesLive = false;
      return;
    }
    throw new Error(`setWatch: ${(response.error as { message?: string }).message ?? "the write failed"}`);
  }
  watchesLive = true;
}
