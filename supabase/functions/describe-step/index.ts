// =============================================================================
// describe-step (SW-09)
// =============================================================================
// A builder's description of one step in, the progression's answers out.
//
//   POST { "kind": "session" | "tool" | "agent" | "team" | "manual" | "check", "text": "..." }
//     -> 200 { answers, unread }
//
// WHO. verify_jwt = true. The builder is read from the verified token
// (_shared/caller.ts); a call with no user gets 401. 20 calls an hour per
// builder (_shared/rateLimit.ts, withinLimitFor), counted under a hash of their
// id by the store the per-address limits use.
//
// WHICH MODEL. _shared/model/: the first of LOVABLE_API_KEY, ANTHROPIC_API_KEY,
// OPENAI_API_KEY that is set, unless DESCRIBE_STEP_PROVIDER names one;
// DESCRIBE_STEP_MODEL overrides the model. With no key: 503.
//
// IT WRITES NOTHING. core.ts holds the order of things and the checks; README.md
// says what is sent, to whom, and what is kept.
// =============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { getCaller } from "../_shared/caller.ts";
import { fail, json, preflight } from "../_shared/cors.ts";
import { callModel, missingKeyMessage, resolveModel, type ModelNames } from "../_shared/model/index.ts";
import { RATE_RULES, withinLimitFor } from "../_shared/rateLimit.ts";
import { databaseRateStore } from "../_shared/rateLimitStore.ts";
import { describeStep } from "./core.ts";

const NAMES: ModelNames = { provider: "DESCRIBE_STEP_PROVIDER", model: "DESCRIBE_STEP_MODEL" };
const WHY = "Describe it fills a step's answers from the builder's words, so this function cannot answer without one.";
/** One short JSON object: a small answer, and a builder waiting on it. */
const CALL = { timeoutMs: 30_000, maxTokens: 1_500, what: "answer" } as const;

const store = databaseRateStore();

serve(async (req: Request) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== "POST") return fail(req, 405, "Use POST.");

  const caller = await getCaller(req);
  if (!caller) return fail(req, 401, "Sign in to describe a step.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(req, 400, "The body must be JSON");
  }

  const env = (name: string) => Deno.env.get(name);
  const resolved = resolveModel(env, NAMES);
  const reply = await describeStep(body, {
    call: resolved ? (system, user) => callModel(resolved, system, user, CALL) : null,
    missingKey: missingKeyMessage(env, NAMES, WHY),
    withinLimit: () => withinLimitFor("describe-step", caller.id, RATE_RULES["describe-step"], store),
  });
  if (reply.status === 429) {
    const res = json(req, reply.body, 429);
    res.headers.set("Retry-After", String(RATE_RULES["describe-step"].windowSeconds));
    return res;
  }
  return json(req, reply.body, reply.status);
});
