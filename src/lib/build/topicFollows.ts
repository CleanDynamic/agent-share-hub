/* CN-08 H28: the topics the reader follows, read and written defensively, the way `watchStore.ts` treats `watches`.

   Until supabase/migrations/20270108120000_cn08_topic_follows.sql is applied the table is missing: the read answers null, Follow is not
   drawn and Home's Following is as it was. A missing table is never a failure of the page. */

import { currentUserId, db } from "@/lib/social/types";

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);
/** The most topics read for one reader; the table holds no more. */
export const TOPIC_FOLLOWS_LIMIT = 100;

export const topicFollowsKey = (userId: string | null) => ["feed", "readTopicFollows", userId] as const;

/** false once the table is known to be missing. */
let live: boolean | null = null;
/** For tests: forget what was learned. */
export const forgetTopicFollows = (): void => {
  live = null;
};

const codeOf = (error: unknown): string => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "";
};

/** The followed topics' slugs; null while there is nothing to follow with. Signed out, an empty list says the table is there. */
export async function readTopicFollows(): Promise<string[] | null> {
  if (live === false) return null;
  const me = await currentUserId();
  const response = await (me
    ? db.from("topic_follows").select("slug").eq("user_id", me).order("created_at", { ascending: false }).limit(TOPIC_FOLLOWS_LIMIT)
    : db.from("topic_follows").select("slug").limit(1));
  if (response.error) {
    const code = codeOf(response.error);
    if (MISSING_CODES.has(code)) {
      live = false;
      return null;
    }
    // The table is there and a signed-out reader may not read it.
    if (!me && code === "42501") return [];
    throw new Error(`readTopicFollows: ${code ? `code ${code}` : "no error code"}`);
  }
  live = true;
  return me ? ((response.data ?? []) as { slug: string }[]).map((row) => row.slug) : [];
}

export async function setTopicFollow(slug: string, on: boolean): Promise<void> {
  const me = await currentUserId();
  if (!me) throw new Error("setTopicFollow: signed out");
  const response = on
    ? await db.from("topic_follows").upsert({ user_id: me, slug }, { onConflict: "user_id,slug", ignoreDuplicates: true })
    : await db.from("topic_follows").delete().eq("user_id", me).eq("slug", slug);
  if (response.error) throw new Error(`setTopicFollow: ${codeOf(response.error) ? `code ${codeOf(response.error)}` : "no error code"}`);
}
