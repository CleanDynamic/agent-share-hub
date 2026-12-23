// CN-12: the weekly email of what changed in the builds a person watches. Off until it is set up; nothing calls it today.
//
// TO TURN IT ON: apply 20270111120000_cn12_no_dead_ends.sql, set the secrets below, schedule one POST a week with the header
// `x-weekly-key`, and set WEEKLY_EMAIL_ENABLED in src/lib/settings/notificationPrefs.ts, which draws the switch.
//   WEEKLY_EMAIL_KEY   what the schedule sends; without it every call is refused
//   EMAIL_API_URL      the sender's address, taking JSON { from, to, subject, text } with a bearer key
//   EMAIL_API_KEY      its key
//   EMAIL_FROM         who it is from
//
// WHO GETS IT. claim_weekly_watched (service role only) gives the people who turned it on, each once a week, with counts of what
// changed. An address goes to the sender and nowhere else: it is never logged and never in a reply. A person claimed whose email the
// sender refused hears nothing that week, rather than twice.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

import { SITE_URL } from "../_shared/site.ts";
import { WEEKLY_SUBJECT, weeklyText, type WeeklyBuild } from "./core.ts";

const reply = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Compared as hashes, so how long it takes says nothing about how much of the key was right. */
async function same(a: string, b: string): Promise<boolean> {
  const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((different, byte, at) => different | (byte ^ y[at]), 0) === 0;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return reply(405, { error: "POST only" });
  const env = (name: string) => Deno.env.get(name) ?? "";
  const key = env("WEEKLY_EMAIL_KEY");
  if (!key || !(await same(request.headers.get("x-weekly-key") ?? "", key))) return reply(401, { error: "Not allowed" });
  const [url, token, from] = [env("EMAIL_API_URL"), env("EMAIL_API_KEY"), env("EMAIL_FROM")];
  // Before anyone is claimed: a week claimed with no sender would be a week lost.
  if (!url.startsWith("https://") || !token || !from) return reply(503, { error: "No sender is set up" });

  const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("claim_weekly_watched", { _limit: 100 });
  if (error) {
    console.error("weekly-email: claim failed", error.code);
    return reply(500, { error: "Couldn't read who asked for it" });
  }
  let sent = 0;
  let refused = 0;
  for (const person of (data ?? []) as { email: string; builds: WeeklyBuild[] }[]) {
    const answer = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: person.email, subject: WEEKLY_SUBJECT, text: weeklyText(person.builds, SITE_URL) }),
    }).catch(() => null);
    if (answer?.ok) sent += 1;
    else refused += 1;
  }
  if (refused > 0) console.error("weekly-email: refused by the sender", refused);
  return reply(200, { sent, refused });
});
