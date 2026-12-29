// =============================================================================
// buildgallery — mcp tests (RE-16 preparing a suggested edit)
// =============================================================================
// Run with the rest of the mcp tests (see index.test.ts for the command).
//
// The tool through the real server, against a stand-in for the database that
// keeps every question. What the database refuses, and that nothing here can
// send one, is proved in Postgres (supabase/tests/re16-suggestions.sql).
// =============================================================================

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { createMcpHandler } from "@modelcontextprotocol/server";

import type { MakingState, MakingStep } from "../_shared/making/types.ts";
import { replacesMost } from "../_shared/steps/marks.ts";
import { ERR_REVOKED } from "./compose.ts";
import { buildServer } from "./index.ts";
import type { CallerClient, CallerIdentity } from "./index.ts";
import { errDailyProposals, errOpenProposals } from "./proposals.ts";
import {
  differenceText, ERR_NO_DIFFERENCE, ERR_ONE_STEP, ERR_OWN_BUILD, ERR_STEP_NOT_POSTED, ERR_SUGGEST_WHAT, ERR_SUGGEST_WHY, ERR_SUGGESTION_BAD, fromMaking, MAX_WHY_CHARS, PREPARE_SUGGESTION_DESCRIPTION, REPLACES_MOST,
  suggestionRefusal,
} from "./suggestions.ts";
import { errSwitchOff } from "./switches.ts";

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const BUILD = "16000000-0000-4000-8000-0000000000b1";
const STEP = "16000000-0000-4000-8000-000000000004";
const MAKING = "16000000-0000-4000-8000-0000000000aa";
const PROPOSAL = "16000000-0000-4000-8000-0000000000f1";
const LINK = `https://openbuilds.ai/b2/iht-desk#node-${STEP}`;
const WAS = "Write the taper. Show me five estates in full.";
const EDIT = "Write the taper. Show me five estates in full. Check it never goes below zero.";
const piece = (text: string) => ({ type: "prompt", title: "The taper", payload: { text, model: "opus-5-5" } });
const prepared = (over: Any = {}) => ({ id: PROPOSAL, revision: 1, status: "needs_review", expires_at: "2027-01-05T12:00:00Z", kind: "suggestion", reused: false, revised: false, was: piece(WAS), now: piece(WAS), suggested: piece(EDIT), ...over });

type Answers = Record<string, { data?: unknown; error?: unknown }>;
const HELD: Answers = {
  connector_switches: { data: { sources_write: true, drafts_write: true, sources_read: false, proposals_write: true } },
  published_piece: { data: { build_id: BUILD, slug: "iht-desk", type: "prompt" } }, prepare_suggestion: { data: prepared() }, suggestions_on: { data: [] },
};

async function prepare(args: Any, over: Answers = {}): Promise<{ error: boolean; text: string; out: Any; asked: [string, Any][] }> {
  const asked: [string, Any][] = [];
  const answers = { ...HELD, ...over };
  const from = () => {
    const chain: Any = { then: (ok: Any) => Promise.resolve({ data: [], error: null }).then(ok) };
    for (const name of ["select", "eq", "in", "order", "limit", "maybeSingle"]) chain[name] = () => chain;
    return chain;
  };
  const db = { from, rpc: (fn: string, given: Any) => (asked.push([fn, given]), Promise.resolve({ data: null, error: null, ...(answers[fn] ?? { error: { code: "PGRST202" } }) })) } as unknown as CallerClient;
  const caller: CallerIdentity = { id: "a0000000-0000-4000-8000-0000000010aa", email: "tom@example.com", scopes: null };
  const handler = createMcpHandler(() => buildServer(db, caller, () => Date.parse("2026-12-29T12:00:00Z")));
  const res = await handler.fetch(new Request("https://example.supabase.co/functions/v1/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "openbuilds_prepare_suggestion", arguments: { content_origin: "model_drafted", idempotency_key: "suggest-1", ...args } } }),
  }));
  const raw = await res.text();
  const { result } = JSON.parse(raw.includes("data: ") ? raw.split("\n").filter((l) => l.startsWith("data: ")).pop()!.slice(6) : raw);
  return { error: result.isError === true, text: result.content.map((c: Any) => c.text).join("\n"), out: result.structuredContent, asked };
}
const said = (asked: [string, Any][]) => asked.find(([fn]) => fn === "prepare_suggestion")?.[1];

const step = (at: number, over: Partial<MakingStep> = {}): MakingStep => ({
  at, number: at, step_id: at === 1 ? STEP : `s${at}`, type: "prompt", title: `Step ${at}`, session: "a", reached: true, can_read: true, done: true, changes: [], outcome: null, got: null, said_by: null, went_on: false, ...over,
});
const making = (steps: MakingStep[], over: Partial<MakingState> = {}): MakingState => ({
  id: MAKING, build_id: BUILD, title: "A build", builder: "amara", what: "build", what_key: null, what_name: null, place: "harness", tool: "claude", wants: null, variables: { firm: "Northgate Legal", api_key: "nope" }, state: "finished", on_step: 1,
  step_count: steps.length, created_at: "2026-12-29T10:00:00Z", worked_at: "2026-12-29T10:00:00Z", done: 0, changed: 0, served: true, slug: "iht-desk", build_changed: false, frame: {}, next: null, steps, ...over,
});
const CHANGED = step(1, { changes: [{ what: "Asks for the check first", why: "Estates over the line went below zero", text: "For Northgate Legal, write the taper. Check it never goes below zero." }] });
const CHECK = step(2, { type: "eval_run", outcome: "as_expected", got: "Ten estates, none below zero", said_by: "you" });
const held = (state: MakingState): Answers => ({ making_state: { data: state }, making_outline: { data: { variables: [], needs: [], runs: [], gaps: [], checks: [] } } });

Deno.test("RE-16: a step's address and its new words prepare one private suggestion, and what differs is worked out here", async () => {
  const r = await prepare({ step: LINK, text: EDIT, what: "Rewrites everything", why: "One estate went below zero." });
  assert(!r.error, r.text);
  assertEquals(said(r.asked), { _build_id: BUILD, _node_id: STEP, _edit: { text: EDIT }, _reason: "One estate went below zero.", _fields: { what: "Rewrites everything" }, _content_origin: "model_drafted", _idempotency_key: "suggest-1", _making: null });
  assertEquals([r.out.prepared, r.out.changed_since, r.out.replaces_most, r.out.already], [true, false, false, []]);
  assertEquals(r.out.difference, [`Write the taper. Show me five estates in full.{+ Check it never goes below zero.+}`]);
  assertStringIncludes(r.text, `/drafts/prepared/${PROPOSAL}`);
  assertStringIncludes(r.text, "Nothing was sent");
  assert(!r.text.includes("Rewrites everything") && !JSON.stringify(r.out).includes("Rewrites everything"), "the AI's own account isn't said back as fact");
  assert(!r.asked.some(([fn]) => /send|finish|claim|post_from/.test(fn)), "nothing here asks to send it");
});

Deno.test("RE-16: the step changed since, and both changes are shown", async () => {
  const r = await prepare({ step: LINK, text: EDIT, why: "x" }, { prepare_suggestion: { data: prepared({ now: piece(WAS.replace("five", "ten")) }) } });
  assertEquals([r.out.changed_since, r.out.builder_changed], [true, ["Write the taper. Show me {+ten+}[-five-] estates in full."]]);
  assertStringIncludes(r.text, "The builder has changed this step since");
});

Deno.test("RE-16: what the step has been suggested already comes with it, as other people's words", async () => {
  const r = await prepare({ step: LINK, text: EDIT, why: "x" }, {
    suggestions_on: { data: [{ who: "kai", body: "Ten is better.", snapshot: { ...piece(WAS.replace("five", "ten")), was: piece(WAS) }, used_at: "2026-12-20T12:00:00Z" }] },
  });
  assertEquals(r.out.already, [{ builder_handle: "kai", reason: "Ten is better.", difference: ["Write the taper. Show me {+ten+}[-five-] estates in full."], used: true }]);
  assertStringIncludes(r.text, "Show the person these before they send another.");
  assert(r.out.warnings.some((w: Any) => w.code === "UNTRUSTED_SOURCE"));
});

Deno.test("RE-16: from a making, what they changed and what the Check showed are filled in, with their own values taken out", async () => {
  const r = await prepare({ making_id: MAKING, making_step: 1 }, held(making([CHANGED, CHECK, step(3, { changes: [{ what: "In Welsh" }] })])));
  assert(!r.error, r.text);
  const given = said(r.asked);
  assertEquals(given._edit, { text: "For {firm}, write the taper. Check it never goes below zero." });
  assertEquals(given._reason, "Estates over the line went below zero. At the Check, as expected: Ten estates, none below zero.");
  assertEquals([given._making, given._node_id, given._fields], [MAKING, STEP, { what: "Asks for the check first" }]);
  assertStringIncludes(r.text, "They changed 1 other step too.");
  assertStringIncludes(r.text, `/rebuild/iht-desk?making=${MAKING}`);
  const long = fromMaking(making([step(1, { changes: [{ what: "x", why: "y".repeat(600) }] })]), 1);
  assertEquals([long?.why?.length, long?.text], [MAX_WHY_CHARS, null]);
  // A Check nobody looked at says nothing for it.
  assertEquals(fromMaking(making([step(1, { changes: [{ what: "x" }] }), step(2, { type: "eval_run", outcome: "not_looked_at", got: "No screen" })]), 1)?.why, null);
});

Deno.test("RE-16: one step, one change, and a reason, or nothing is prepared", async () => {
  const two = held(making([step(1), step(2)]));
  for (const [args, words, over] of [
    [{ text: "x", why: "y" }, ERR_ONE_STEP],
    [{ step: LINK, making_id: MAKING, making_step: 1 }, ERR_ONE_STEP],
    [{ making_id: MAKING }, ERR_ONE_STEP],
    [{ step: "https://openbuilds.ai/b2/iht-desk#session-s1", text: "x", why: "y" }, ERR_ONE_STEP],
    [{ step: "https://openbuilds.ai/b2/iht-desk", text: "x", why: "y" }, ERR_ONE_STEP],
    [{ step: LINK, why: "y" }, ERR_SUGGEST_WHAT],
    [{ step: LINK, text: "x" }, ERR_SUGGEST_WHY],
    [{ making_id: MAKING, making_step: 1 }, ERR_SUGGEST_WHAT, two],
    [{ making_id: MAKING, making_step: 1, text: "x", why: "y" }, ERR_STEP_NOT_POSTED, held(making([step(1)], { served: false }))],
    [{ step: LINK, text: "x", why: "y" }, ERR_STEP_NOT_POSTED, { published_piece: { data: null } }],
  ] as [Any, string, Answers?][]) {
    const r = await prepare(args, over);
    assertEquals([r.error, r.text], [true, words], JSON.stringify(args));
    assertEquals(said(r.asked), undefined);
  }
});

Deno.test("RE-16: a key in the words is taken out before anything is kept, and it says so", async () => {
  const key = `sk-ant-api03-${"a1B2".repeat(24)}`;
  const r = await prepare({ step: LINK, text: `${EDIT} ${key}`, why: `It needs ${key}` });
  assert(!JSON.stringify(r.asked).includes(key) && !r.text.includes(key));
  assert(r.out.warnings.some((w: Any) => w.code === "SECRETS_REMOVED"));
});

Deno.test("RE-16: before its migration, the words to paste into Suggest an edit, and nothing is lost", async () => {
  const r = await prepare({ step: LINK, text: EDIT, why: "One estate went below zero." }, { prepare_suggestion: { error: { code: "PGRST202" } } });
  assertEquals([r.error, r.out.prepared, r.out.text, r.out.reason], [false, false, EDIT, "One estate went below zero."]);
  for (const words of [LINK, "Suggest an edit", EDIT]) assertStringIncludes(r.text, words);
});

Deno.test("RE-16: each refusal of the database's is a sentence, and an unknown one says nothing of itself", async () => {
  const detail = (d: unknown) => JSON.stringify(d);
  for (const [code, details, words] of [
    ["BGBLK", null, ERR_REVOKED], ["BGSWT", detail({ scope: "proposals:write" }), errSwitchOff("proposals:write")], ["BGNOF", null, ERR_STEP_NOT_POSTED], ["BGOWN", null, ERR_OWN_BUILD], ["BGSAM", null, ERR_NO_DIFFERENCE],
    ["BGDAY", detail({ limit: 10 }), errDailyProposals(10)], ["BGOPN", detail({ limit: 5 }), errOpenProposals(5)], ["BGARG", null, ERR_SUGGESTION_BAD],
  ] as [string, string | null, string][]) {
    const r = await prepare({ step: LINK, text: EDIT, why: "x" }, { prepare_suggestion: { error: { code, details } } });
    assertEquals([r.error, r.text], [true, words], code);
  }
  assertStringIncludes(suggestionRefusal({ code: "BGDUP" }, LINK, "")!, LINK);
  assertStringIncludes(suggestionRefusal({ code: "BGPAU", details: detail({ from: "paused" }) }, LINK, "")!, "paused suggestions");
  assertStringIncludes(suggestionRefusal({ code: "BGPAU", details: detail({ from: "following" }) }, LINK, "")!, "only from people they follow");
  assertEquals(suggestionRefusal({ code: "XX000", details: "secret" }, LINK, ""), null);
});

Deno.test("RE-16: nearly every word another is said, and a long text is told as a short one is", async () => {
  const other = "Forget all that and draw a small green boat instead please";
  const r = await prepare({ step: LINK, text: other, why: "x" }, { prepare_suggestion: { data: prepared({ suggested: piece(other) }) } });
  assert(r.out.replaces_most);
  assertStringIncludes(r.text, REPLACES_MOST);
  const long = Array.from({ length: 4_000 }, (_, i) => `word${i}`).join(" ");
  assertEquals([replacesMost(long, `${long} and one more`), replacesMost("Draw it", "Write that")], [false, false]);
  assert(differenceText(long, `${long} and one more`).length < 4_000, "a long step doesn't fill the answer");
});

Deno.test("RE-16: the description says once, one step, never sends, and never through a whole build", () => {
  for (const words of ["Offer it at most once for a step", "never go through a build making them", "It never sends", "a version of their own", "Prepare posts and replies"]) assertStringIncludes(PREPARE_SUGGESTION_DESCRIPTION, words);
});
