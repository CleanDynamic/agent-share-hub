// =============================================================================
// buildgallery — mcp tests (RE-14 making someone's build)
// =============================================================================
// Run with the rest of the mcp tests (see index.test.ts for the command).
//
// The story (making.story.ts) is told through the real server over
// what the real SQL answered (supabase/tests/re14-recorded.json, kept by
// supabase/tests/local/re14-record.ts). Every question to the database has to be
// the one asked then, so a change to either side is seen here.
// =============================================================================

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { createMcpHandler } from "@modelcontextprotocol/server";

import { type Driver, tell, type Told } from "./making.story.ts";
import { FORMAT_FILES } from "../_shared/format/index.ts";
import { KEPT_BACK, KEY_NAMED } from "../_shared/making/text.ts";
import type { MakingOutline, MakingState, MakingStep } from "../_shared/making/types.ts";
import { ERR_REVOKED } from "./compose.ts";
import { MAKING_PAGE_MAX_CHARS, PUBLIC_RESULT_MAX_CHARS } from "./constants.ts";
import { buildServer } from "./index.ts";
import type { CallerClient, CallerIdentity } from "./index.ts";
import {
  afterRecording, ERR_MAKING_BAD, ERR_MAKING_GONE, ERR_MAKING_NOT_FOUND, ERR_MAKING_NOT_LIVE, ERR_MAKING_OTHER_TOOL, ERR_MAKING_START, ERR_NOTHING_TO_RECORD, ERR_ONLY_THE_PERSON, ERR_STEP_NOT_THERE, ERR_WHO_SAYS,
  MAKING_UNREADABLE, makingRefusal, NEXT_STEP_DESCRIPTION, RECORD_STEP_DESCRIPTION, START_MAKING_DESCRIPTION, stepsNow, waitingAt,
} from "./making.ts";

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Rpc = (client: string, fn: string, args: Any) => { data: unknown; error: unknown };

const MAKING = "14000000-0000-4000-8000-0000000000aa";
const read = (path: string): Any => JSON.parse(Deno.readTextFileSync(new URL(path, import.meta.url)));

async function call(rpc: Rpc, client: string, name: string, args: Any): Promise<Told & { logged: string }> {
  const caller: CallerIdentity = { id: "a0000000-0000-4000-8000-0000000010aa", email: "mel@example.com", scopes: null };
  const from = (table: string) => {
    const calls: unknown[] = [];
    const chain: Any = { then: (ok: Any, no: Any) => Promise.resolve().then(() => rpc(client, `from ${table}`, JSON.parse(JSON.stringify(calls)))).then(ok, no) };
    for (const name of ["select", "eq", "in", "is", "order", "limit", "range", "maybeSingle", "overrideTypes"]) chain[name] = (...a: unknown[]) => (calls.push([name, ...a]), chain);
    return chain;
  };
  const db = { from, rpc: (fn: string, a: Any) => Promise.resolve(rpc(client, fn, a ?? {})) } as unknown as CallerClient;
  const handler = createMcpHandler(() => buildServer(db, caller, () => Date.parse("2026-12-29T12:00:00Z")));
  const logged: string[] = [];
  const real = { error: console.error, warn: console.warn, log: console.log };
  for (const k of Object.keys(real) as Array<keyof typeof real>) console[k] = (...a: unknown[]) => void logged.push(a.map(String).join(" "));
  try {
    const res = await handler.fetch(new Request("https://example.supabase.co/functions/v1/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: `openbuilds_${name}`, arguments: args } }),
    }));
    const raw = await res.text();
    const { result, error } = JSON.parse(raw.includes("data: ") ? raw.split("\n").filter((l) => l.startsWith("data: ")).pop()!.slice(6) : raw);
    if (error) throw new Error(JSON.stringify(error));
    return { error: result.isError === true, text: result.content.map((c: Any) => c.text).join("\n"), out: result.structuredContent, logged: logged.join("\n") };
  } finally {
    Object.assign(console, real);
  }
}

const SWITCHES = { sources_write: true, drafts_write: true, sources_read: true, proposals_write: false };
/** Answers with these, and with the switches on. Anything else is as if the migration weren't there. */
const stub = (answers: Record<string, { data?: unknown; error?: unknown }>, asked: string[] = []): Rpc => (_client, fn) => {
  if (fn === "connector_switches") return { data: SWITCHES, error: null };
  asked.push(fn);
  return { data: null, error: null, ...(answers[fn] ?? { error: { code: "PGRST202" } }) };
};

const step = (at: number, over: Partial<MakingStep> = {}): MakingStep => ({
  at, number: at, step_id: `s${at}`, type: "prompt", title: `Step ${at}`, session: "a", reached: false, can_read: true, done: false, changes: [], outcome: null, got: null, said_by: null, went_on: false, ...over,
});
const making = (steps: MakingStep[], over: Partial<MakingState> = {}): MakingState => ({
  id: MAKING, build_id: MAKING, title: "A build", builder: "amara", what: "build", what_key: null, what_name: null, place: "harness", tool: "claude-code", wants: null, variables: {}, state: "making", on_step: 1,
  step_count: steps.length, created_at: "2026-12-29T10:00:00Z", worked_at: "2026-12-29T10:00:00Z", done: 0, changed: 0, served: true, slug: "a-build", build_changed: false, frame: {}, next: steps.find((s) => !s.done)?.at ?? null, steps, ...over,
});
const EMPTY: MakingOutline = { variables: [], needs: [], runs: [], gaps: [], checks: [] };

Deno.test("RE-14: RE-00's invoice-tool is made, stopped, put right, carried on and finished, over what the real SQL answered", async () => {
  const { answers, asked } = read("../../tests/re14-recorded.json") as { answers: Any[]; asked: [string, Any, number][] };
  const { build_id, rows } = read("../../../e2e/connector/fixtures/from-output/invoice-tool/recorded.json");
  let n = 0;
  let different = "";
  const rpc: Rpc = (_client, fn, args) => {
    const [was, given, at] = asked[n] ?? ["nothing", null, 0];
    // The server would read a throw here as the database being away, so it is kept and said after the call.
    if (!different && JSON.stringify([fn, args]) !== JSON.stringify([was, given])) different = `question ${n} was ${JSON.stringify([was, given])}, and is ${JSON.stringify([fn, args])}. Run supabase/tests/local/re14-record.ts again if it should be`;
    n += 1;
    return structuredClone(answers[at]);
  };
  const driver: Driver = {
    call: async (client, name, args) => {
      const told = await call(rpc, client, name, JSON.parse(JSON.stringify(args)));
      assertEquals(different, "");
      return told;
    },
    page: (fn, args) => Promise.resolve(rpc("", fn, args).data),
    sql: () => Promise.resolve(""),
    must: (said, label, more) => assert(said, `${label}\n${JSON.stringify(more ?? "").slice(0, 1500)}`),
    invoice: { build: build_id, nodes: rows.build_nodes },
  };
  await tell(driver);
  assertEquals(n, asked.length, "every question was asked");
});

Deno.test("RE-14: before its migration, start_making says how to go on without it, and nothing is lost", async () => {
  const rpc = stub({ published_live: { data: true }, build_is_served: { data: true } });
  for (const args of [{}, { build: MAKING, place: "chat" }]) {
    const r = await call(rpc, "claude", "start_making", args);
    assertEquals([r.error, r.out.saved, r.out.making], [false, false, null], r.text);
    assertStringIncludes(r.text, ERR_MAKING_NOT_LIVE);
  }
  for (const [name, args] of [["next_step", { making_id: MAKING }], ["record_step", { making_id: MAKING, step: 1, done: true }]] as const) {
    const r = await call(rpc, "claude", name, args);
    assertEquals([r.error, r.text], [true, ERR_MAKING_NOT_LIVE]);
  }
});

Deno.test("RE-14: what doesn't make sense is refused before the database is asked", async () => {
  const asked: string[] = [];
  const rpc = stub({}, asked);
  const said: [string, Any, string][] = [
    ["start_making", { build: "https://openbuilds.ai/b2/x" }, ERR_MAKING_START],
    ["start_making", { build: "https://openbuilds.ai/b2/x", place: "chat", making_id: MAKING }, ERR_MAKING_START],
    ["start_making", { place: "chat" }, ERR_MAKING_START],
    ["record_step", { making_id: MAKING, step: 1 }, ERR_NOTHING_TO_RECORD],
    ["record_step", { making_id: MAKING, step: 1, outcome: "as_expected" }, ERR_WHO_SAYS],
    ["record_step", { making_id: MAKING, step: 1, outcome: "skipped", who_says: "ai" }, ERR_ONLY_THE_PERSON],
    ["record_step", { making_id: MAKING, step: 1, go_on: true, who_says: "ai" }, ERR_ONLY_THE_PERSON],
  ];
  for (const [name, args, text] of said) assertEquals([(await call(rpc, "claude", name, args)).text, asked], [text, []]);
});

Deno.test("RE-14: each refusal of the database's is a sentence, and an unknown one says nothing of itself", async () => {
  const of = (code: string, about: "start" | "making" | "step" = "making") => makingRefusal({ code, details: '{"limit": 50}' }, about, ERR_REVOKED);
  assertEquals([of("BGBLK"), of("BGNOF"), of("BGNOF", "step"), of("BGSCP"), of("BGGON"), of("BGARG"), of("XX000")], [ERR_REVOKED, ERR_MAKING_NOT_FOUND, ERR_STEP_NOT_THERE, ERR_MAKING_OTHER_TOOL, ERR_MAKING_GONE, ERR_MAKING_BAD, null]);
  assertStringIncludes(of("BGOPN")!, "50 builds");
  assertStringIncludes(of("BGSWT")!, "Compose drafts");
  const r = await call(stub({ making_state: { error: { code: "XX000", message: "the person's words" } }, making_outline: { data: EMPTY } }), "claude", "next_step", { making_id: MAKING });
  assertEquals([r.error, r.text, r.logged.includes("the person's words")], [true, MAKING_UNREADABLE, false]);
});

Deno.test("RE-14: the stop is the database's: when it refuses a step, the Check it names is what comes back", async () => {
  const state = making([step(1, { done: true, reached: true }), step(2, { type: "eval_run", title: null }), step(3, { session: "b" })], { next: 3 });
  // Its own reading would say so first; with a session that ran beside, it doesn't, and the database still can.
  state.frame.beside = { b: ["a"] };
  const outline = { ...EMPTY, checks: [{ at: 2, payload: { tested: "The rows add up" } }] };
  const r = await call(stub({ making_state: { data: state }, making_outline: { data: outline }, making_step_copies: { error: { code: "BGCHK", details: '{"at": 2, "outcome": null}' } } }), "claude", "next_step", { making_id: MAKING });
  assertEquals([r.error, r.out.status, r.out.check.step, r.out.text], [false, "waiting_at_check", 2, null]);
  assertStringIncludes(r.text, "The rows add up");
});

Deno.test("RE-14: which step is next, alone and side by side", () => {
  const check = step(2, { type: "eval_run" });
  const beside = { frame: { beside: { b: ["c"], c: ["b"] } } };
  const s = making([step(1, { done: true }), check, step(3, { session: "b" }), step(4, { session: "b" }), step(5, { session: "c" })], beside);
  assertEquals([waitingAt(s, 3)?.at, waitingAt(s, 2), stepsNow(s, 5)], [2, null, [2]]);
  const on = making([step(1, { done: true }), { ...check, outcome: "skipped", done: true }, step(3, { session: "b" }), step(4, { session: "b" }), step(5, { session: "c" })], beside);
  assertEquals([stepsNow(on, 1), stepsNow(on, 5)], [[3], [3, 5]]);
  assertEquals(waitingAt(making([{ ...check, at: 1, outcome: "not_as_expected" }, step(2)]), 2)?.at, 1);
  assertEquals(waitingAt(making([{ ...check, at: 1, outcome: "not_as_expected", went_on: true }, step(2)]), 2), null);
});

Deno.test("RE-14: the largest page fits one result, and says to get the rest", async () => {
  const state = making([step(1), step(2)]);
  const copy = { ...step(1), step: { id: "s1", type: "prompt", title: "Step 1", payload: { text: "£".repeat(200_000) }, pieces: [] } };
  const r = await call(stub({ making_state: { data: state }, making_outline: { data: EMPTY }, making_step_copies: { data: [copy] } }), "claude", "next_step", { making_id: MAKING, max_chars: MAKING_PAGE_MAX_CHARS });
  assert(r.text.length + JSON.stringify(r.out).length < PUBLIC_RESULT_MAX_CHARS, `${r.text.length} and ${JSON.stringify(r.out).length}`);
  assertStringIncludes(r.text, "Don't start until you have the rest");
});

Deno.test("RE-14: the database's rules for a variable and for a key are the ones the page uses", () => {
  const sql = Deno.readTextFileSync(new URL("../../migrations/20270120120000_re12_makings.sql", import.meta.url));
  const outline = sql.slice(sql.indexOf("FUNCTION public.making_outline"));
  const kept = /f\.key NOT IN \(([^)]*)\)/.exec(outline)![1].match(/[a-z_]+/g)!;
  assertEquals(kept.sort(), [...KEPT_BACK].sort());
  assertStringIncludes(sql, `'${KEY_NAMED.source}'`);
});

Deno.test("RE-14: the descriptions say whose build it is, what stops, and what only the person can say", () => {
  assertStringIncludes(START_MAKING_DESCRIPTION, "someone else's posted build");
  assertStringIncludes(START_MAKING_DESCRIPTION, "openbuilds_start_breakdown");
  assertStringIncludes(NEXT_STEP_DESCRIPTION, "exactly as written");
  assertStringIncludes(RECORD_STEP_DESCRIPTION, "Only the person can skip a Check");
  assertStringIncludes(FORMAT_FILES["make-a-build.md"], "never say it does");
});

Deno.test("RE-15: the end asks before anything is prepared, gives the page where it is, and never sends a version itself", () => {
  const done = { at: 3, done: true, changes: [], outcome: null, said_by: null, went_on: false, stands: false, next: null, state: "finished" as const, step_count: 3, left: 0 };
  const said = afterRecording({ ...done, slug: "invoice-tool" }, null, { making_id: MAKING, done: true }).join("\n");
  assertStringIncludes(said, '"Your version is done. Shall I prepare it to post?" Do nothing about it unless they say yes.');
  assertStringIncludes(said, `/rebuild/invoice-tool?making=${MAKING}`);
  assert(!afterRecording({ ...done, slug: null }, null, { making_id: MAKING, done: true }).join("\n").includes("/rebuild/"));
  const guide = FORMAT_FILES["make-a-build.md"];
  for (const words of ["Shall I prepare it to post?", "`rebuild_of`", "`breakdown_id`", "`left_out`"]) assertStringIncludes(guide, words);
});

Deno.test("RE-15: the words sent in place of a step's reach the database with what kind of change it was, cleared of keys", async () => {
  const asked: Any[] = [];
  const rpc: Rpc = (_client, fn, args) => {
    asked.push([fn, args]);
    return { data: { at: 1, done: true, changes: args._said?.changes ?? [], outcome: null, said_by: null, went_on: false, stands: false, next: 2, state: "making", step_count: 3, left: 2 }, error: null };
  };
  const key = `sk-ant-api03-${"a1B2".repeat(24)}`;
  const { error } = await call(rpc, "claude-code", "record_step", { making_id: MAKING, step: 1, done: true, changes: [{ what: "Asked in Welsh", text: `Ysgrifennwch. ${key}` }, { what: "Not ours", kind: "left_out" }] });
  assert(!error);
  const [change, left] = asked.find(([fn]) => fn === "record_making_step")[1]._said.changes;
  assertEquals([change.kind, left], ["changed", { what: "Not ours", kind: "left_out" }]);
  assert(change.text.startsWith("Ysgrifennwch.") && !change.text.includes(key));
});
