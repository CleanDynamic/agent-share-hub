/* CN-09 H13: "Notify me of new builds", the bell on a profile. One row per person asked about, in `follow_notices`
   (supabase/migrations/20270109120000_cn09_attention.sql, written, not applied): off for everyone until they press it, private to the
   reader, and gone when they unfollow. Until the migration is applied the read answers null and the bell is not drawn. */

import { currentUserId, db, socialError } from "@/lib/social/types";

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);

/** null: not known yet. */
let live: boolean | null = null;

/** For tests: forget what was learned. */
export const forgetNewBuildNotices = (): void => {
  live = null;
};

/** Whether the reader asked to hear about this person's new builds; null when it cannot be known (signed out, or no table). */
export async function readNewBuildNotice(makerId: string): Promise<boolean | null> {
  if (live === false) return null;
  const me = await currentUserId();
  if (!me || !makerId) return null;
  const response = await db.from("follow_notices").select("following_id").eq("follower_id", me).eq("following_id", makerId).limit(1);
  if (response.error) {
    if (MISSING_CODES.has((response.error as { code?: string }).code ?? "")) {
      live = false;
      return null;
    }
    throw socialError("readNewBuildNotice", response);
  }
  live = true;
  return (response.data ?? []).length > 0;
}

/** Ask, or stop asking. The database takes it only from a follower. */
export async function setNewBuildNotice(makerId: string, on: boolean): Promise<void> {
  const me = await currentUserId();
  if (!me) throw socialError("setNewBuildNotice", { error: { message: "signed out" } });
  const table = db.from("follow_notices");
  const response = on
    ? await table.upsert({ follower_id: me, following_id: makerId }, { onConflict: "follower_id,following_id", ignoreDuplicates: true })
    : await table.delete().eq("follower_id", me).eq("following_id", makerId);
  if (response.error) throw socialError("setNewBuildNotice", response);
}
