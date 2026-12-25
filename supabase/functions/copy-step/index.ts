// =============================================================================
// copy-step (RP-02)
// =============================================================================
// A step passed on with words keeps a copy, so the words still make sense after an edit. It is someone else's work under someone else's
// name, so the browser never makes it: this reads the posted step from the database, copies its method by the site's own rules
// (_shared/steps/method.ts), and leaves the copy in step_copies with a stamp of what the step held. create_repost takes it from there.
//
//   POST { step } -> 200 { ok: true } (core.ts)
//
// WHO. verify_jwt = true, and the caller is read from the verified token (_shared/caller.ts); a call with no user gets 401. 120 calls an
// hour per person (_shared/rateLimit.ts, withinLimitFor).
//
// READS a posted step only: step_copy_source answers nothing for a draft. WRITES one row of step_copies, keyed by the step, that nobody but
// the database's own functions can read. The log carries a status and nothing about the step.
// =============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller } from "../_shared/caller.ts";
import { fail, json, preflight } from "../_shared/cors.ts";
import { RATE_RULES, withinLimitFor } from "../_shared/rateLimit.ts";
import { databaseRateStore } from "../_shared/rateLimitStore.ts";
import type { CopySource } from "../_shared/steps/copy.ts";
import { COPY_STEP_COPY, copyStep } from "./core.ts";

const store = databaseRateStore();
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

serve(async (req: Request) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== "POST") return fail(req, 405, "Use POST.");

  const caller = await getCaller(req);
  if (!caller) return fail(req, 401, COPY_STEP_COPY.signIn);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(req, 400, COPY_STEP_COPY.bad);
  }

  try {
    const reply = await copyStep(body, {
      withinLimit: () => withinLimitFor("copy-step", caller.id, RATE_RULES["copy-step"], store),
      read: async (step) => {
        const { data, error } = await db.rpc("step_copy_source", { _node: step });
        if (error) throw new Error("step_copy_source");
        return (data ?? null) as CopySource | null;
      },
      keep: async (step, stamp, copy) => {
        const { error } = await db.rpc("keep_step_copy", { _node: step, _stamp: stamp, _snapshot: copy });
        if (error) throw new Error("keep_step_copy");
      },
    });
    console.log(`copy-step: ${reply.status}`);
    const res = json(req, reply.body, reply.status);
    if (reply.status === 429) res.headers.set("Retry-After", String(RATE_RULES["copy-step"].windowSeconds));
    return res;
  } catch (err) {
    console.error("copy-step: failed:", (err as Error)?.message ?? "error");
    return fail(req, 500, COPY_STEP_COPY.failed);
  }
});
