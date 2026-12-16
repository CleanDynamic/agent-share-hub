// =============================================================================
// check-post (CM-02)
// =============================================================================
// Runs before a post or reply is written. A post is not in the database, and so not in anyone's feed, until this has said ok.
//
//   POST { kind, text, attachments, names } -> 200 { ok, found, unchecked } (core.ts)
//
// WHO. verify_jwt = true, and the caller is read from the verified token (_shared/caller.ts); a call with no user gets 401. 120 calls
// an hour per person (_shared/rateLimit.ts, withinLimitFor).
//
// FILES. A media path is read from the build-media bucket with the service role, and only under `entries/<the caller's id>/`.
// WRITES NOTHING. It calls no provider and keeps nothing: the log carries a status and counts, never a value or a name.
// =============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller } from "../_shared/caller.ts";
import { fail, json, preflight } from "../_shared/cors.ts";
import { RATE_RULES, withinLimitFor } from "../_shared/rateLimit.ts";
import { databaseRateStore } from "../_shared/rateLimitStore.ts";
import { CHECK_POST_COPY, checkPost } from "./core.ts";

const BUCKET = "build-media";
const store = databaseRateStore();
const storage = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").storage.from(BUCKET);

serve(async (req: Request) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== "POST") return fail(req, 405, "Use POST.");

  const caller = await getCaller(req);
  if (!caller) return fail(req, 401, CHECK_POST_COPY.signIn);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(req, 400, CHECK_POST_COPY.failed);
  }

  try {
    const reply = await checkPost(body, {
      callerId: caller.id,
      withinLimit: () => withinLimitFor("check-post", caller.id, RATE_RULES["check-post"], store),
      readFile: async (path) => {
        const { data, error } = await storage.download(path);
        if (error || !data) return null;
        return new Uint8Array(await data.arrayBuffer());
      },
    });
    // The log says what happened, never what was found.
    const outcome = reply.status === 200 ? (reply.body.ok ? "ok" : `blocked found=${reply.body.found.length} unchecked=${reply.body.unchecked.length}`) : `refused ${reply.status}`;
    console.log(`check-post: ${outcome}`);
    const res = json(req, reply.body, reply.status);
    if (reply.status === 429) res.headers.set("Retry-After", String(RATE_RULES["check-post"].windowSeconds));
    return res;
  } catch (err) {
    console.error("check-post: failed:", (err as Error)?.name ?? "error");
    return fail(req, 500, CHECK_POST_COPY.failed);
  }
});
