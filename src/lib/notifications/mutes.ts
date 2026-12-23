import { supabase } from "@/integrations/supabase/client";
import { FOLLOW_DEFAULTS, readPostFollow, setPostFollow } from "@/lib/openbuilds/follows";
import { setWatch } from "@/lib/watch/watchStore";

/* CS-11: Mute. A reader's own rows in build_mutes (20261206120000_cs11_notifications.sql). Until it is applied the table is not
   there: a read says nobody is muted, and a write says it could not. The table is not in the generated types until then. */

const table = () => supabase.from("build_mutes" as never);

/** The builds the reader muted, among `buildIds`. Missing table, or any error: none. */
export async function getMutedBuilds(userId: string, buildIds: readonly string[]): Promise<Set<string>> {
  if (buildIds.length === 0) return new Set();
  const { data, error } = await table().select("build_id").eq("user_id", userId).in("build_id", [...buildIds]).limit(buildIds.length);
  if (error) return new Set();
  return new Set(((data ?? []) as unknown as Array<{ build_id: string }>).map((row) => row.build_id));
}

export async function muteBuild(userId: string, buildId: string): Promise<void> {
  const { error } = await table().upsert({ user_id: userId, build_id: buildId } as never, { onConflict: "user_id,build_id", ignoreDuplicates: true });
  if (error) throw error;
}

export async function unmuteBuild(userId: string, buildId: string): Promise<void> {
  const { error } = await table().delete().eq("user_id", userId).eq("build_id", buildId);
  if (error) throw error;
}

/** CN-09 H14: mute one thread, or hear it again: a build's at its address, a post's on its row. Heard again is what taking part in it
    gives: Everything on a build's thread, the level it began at on a post. */
export async function muteThread(thread: { kind: "build" | "post"; key: string }, on: boolean): Promise<void> {
  if (thread.kind === "build") return setWatch(thread.key, on ? "muted" : "everything");
  const { follow } = await readPostFollow(thread.key);
  await setPostFollow(thread.key, { level: on ? "muted" : FOLLOW_DEFAULTS[follow?.reason ?? "followed"] }, follow);
}
