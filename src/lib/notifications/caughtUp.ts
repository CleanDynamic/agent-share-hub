// RE-17: when someone last caught up with the people they follow. One time, kept by their own press of Mark as caught up in
// Activity (public.mark_caught_up, 20270122120000_re17_caught_up.sql), and where their AI starts when they ask what's new.
// Reading a feed never moves it, here or in a connected tool.

import { isMissingFunction } from "@/lib/making/makings";
import { db, socialError } from "@/lib/social/types";

/** The table isn't there yet: Postgres 42P01, PostgREST PGRST205 or PGRST200. */
const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);

/** Before the migration `live` is false, and Activity doesn't offer it. */
export interface CaughtUp {
  live: boolean;
  at: string | null;
}

export async function getCaughtUp(userId: string): Promise<CaughtUp> {
  const response = await db.from("feed_marks").select("caught_up_at").eq("user_id", userId).limit(1).maybeSingle();
  if (response.error) {
    if (MISSING_CODES.has((response.error as { code?: string }).code ?? "")) return { live: false, at: null };
    throw socialError("getCaughtUp", response);
  }
  return { live: true, at: (response.data as { caught_up_at: string } | null)?.caught_up_at ?? null };
}

export async function markCaughtUp(): Promise<CaughtUp> {
  const response = await db.rpc("mark_caught_up", {});
  if (response.error) {
    if (isMissingFunction(response.error)) return { live: false, at: null };
    throw socialError("markCaughtUp", response);
  }
  return { live: true, at: response.data as string };
}
