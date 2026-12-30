// =============================================================================
// buildgallery — mcp: what a connected tool may do (MC-09)
// =============================================================================
// Run as index.test.ts says. No Supabase: a fake client answers connector_switches and records everything else.
//
// Each switch, turned off, refuses its tools with a message naming the switch, before the tool reads or writes
// anything; turned on, the switch no longer refuses. A switch turned off takes effect on the next call (nothing is
// cached). A token with the series' scopes must carry the one needed. Before the migration the defaults hold; a
// failure to read the switches refuses.
// =============================================================================

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { createMcpHandler } from "@modelcontextprotocol/server";

import { buildServer } from "./index.ts";
import type { CallerClient, CallerIdentity } from "./index.ts";
import {
  DEFAULT_SWITCHES,
  ERR_SWITCHES_UNREADABLE,
  errSwitchOff,
  readSwitches,
  requireScopes,
  reconnectResponse,
  SWITCH_SCOPES,
  SWITCHES,
  switchAllows,
  switchesOf,
  type Switches,
  TOOL_SWITCHES,
  tokenAllows,
} from "./switches.ts";

const ENDPOINT = "https://zybdotagjwektucfdkri.supabase.co/functions/v1/mcp";
const USER = "3f6c1e02-9b1a-4f7d-8d02-1c2f5a9e77b4";
const SOURCE = "6c000000-0000-4000-8000-000000000001";
const DRAFT = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const IMPORT = "7d000000-0000-4000-8000-000000000001";
const NO_SCOPES: CallerIdentity = { id: USER, email: null, scopes: null };
const ALL_SCOPES: CallerIdentity = { id: USER, email: null, scopes: SWITCH_SCOPES.split(" ") };

/** Arguments each tool's schema takes, so the call reaches the tool's own code. */
const ARGS: Record<string, Record<string, unknown>> = {
  openbuilds_next_pass: { breakdown_id: DRAFT },
  openbuilds_record_findings: { breakdown_id: DRAFT },
  openbuilds_next_step: { making_id: DRAFT },
  openbuilds_record_step: { making_id: DRAFT, step: 1 },
  openbuilds_check_breakdown: { breakdown_id: DRAFT },
  openbuilds_get_breakdown: { breakdown_id: DRAFT },
  openbuilds_list_drafts: {},
  openbuilds_begin_import: { client: "claude" },
  openbuilds_append_chunk: { import_id: IMPORT, seq: 1, text: "hello" },
  openbuilds_finish_import: { import_id: IMPORT, expected_chunks: 1 },
  openbuilds_get_import_status: { import_id: IMPORT },
  openbuilds_list_imports: {},
  openbuilds_upload_files: { draft_id: DRAFT, files: [{ name: "a.png", media_type: "image/png", size: 10, sha256: "a".repeat(64) }] },
  openbuilds_create_draft: { document: { format: "openbuilds-build", version: 1 } },
  openbuilds_update_draft: { draft_id: DRAFT, base_revision: 1, patches: [{ op: "set_title", value: { value: "Taper", source: "ai_written" } }] },
  openbuilds_get_draft: { draft_id: DRAFT },
  openbuilds_preview_draft: { draft_id: DRAFT },
  openbuilds_list_my_work: {},
  openbuilds_list_sources: {},
  openbuilds_get_source: { source_id: SOURCE },
  openbuilds_group_sources: { source_ids: [SOURCE], name: "Taper work" },
};

interface Setup {
  /** What connector_switches answers, call by call; the last one repeats. */
  switches?: Array<{ data?: unknown; error?: { code: string } | null }>;
}

function fake(setup: Setup = {}) {
  const tables: string[] = [];
  const rpcs: string[] = [];
  let switchReads = 0;
  const answers = setup.switches ?? [{ data: DEFAULT_SWITCHES }];
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "is", "not", "ilike", "gte", "lt", "limit", "order", "range", "overrideTypes", "maybeSingle", "single", "insert", "update", "upsert"]) {
    chain[m] = () => chain;
  }
  chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ data: null, error: { code: "PGRST205" }, count: 0 }).then(resolve);
  const client = {
    from(table: string) {
      tables.push(table);
      return chain;
    },
    rpc(fn: string) {
      if (fn === "connector_switches") {
        const a = answers[Math.min(switchReads++, answers.length - 1)];
        return Promise.resolve({ data: a.data ?? null, error: a.error ?? null });
      }
      rpcs.push(fn);
      return Promise.resolve({ data: null, error: { code: "PGRST202" } });
    },
    storage: {
      from: () => ({
        list: () => Promise.resolve({ data: [], error: null }),
        download: () => Promise.resolve({ data: null, error: { message: "none" } }),
        upload: () => Promise.resolve({ data: null, error: { message: "none" } }),
        remove: () => Promise.resolve({ data: [], error: null }),
        createSignedUploadUrl: () => Promise.resolve({ data: null, error: { message: "none" } }),
      }),
    },
  };
  return { client: client as unknown as CallerClient, tables, rpcs, switchReads: () => switchReads };
}

async function callOn(f: ReturnType<typeof fake>, name: string, caller: CallerIdentity) {
  const handler = createMcpHandler(() => buildServer(f.client, caller));
  const res = await handler.fetch(new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: ARGS[name] ?? {} } }),
  }));
  const raw = await res.text();
  const json = raw.startsWith("event:") || raw.includes("\ndata: ")
    ? JSON.parse(raw.split("\n").filter((l) => l.startsWith("data: ")).pop()!.slice(6))
    : JSON.parse(raw);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  return { result, text: result?.content?.map((c) => c.text).join("\n") ?? JSON.stringify(json.error) };
}

async function call(name: string, switches: Switches, caller: CallerIdentity = NO_SCOPES) {
  const f = fake({ switches: [{ data: switches }] });
  return { ...f, ...(await callOn(f, name, caller)) };
}

const off = (key: keyof Switches): Switches => ({ sources_write: true, drafts_write: true, sources_read: true, proposals_write: true, [key]: false });
const allOn: Switches = { sources_write: true, drafts_write: true, sources_read: true, proposals_write: true };

// -----------------------------------------------------------------------------
// The rule
// -----------------------------------------------------------------------------

Deno.test("MC-09: the four switches, their scopes and their defaults are the reference README's", () => {
  assertEquals(SWITCHES.map((s) => [s.label, s.scope, s.on]), [
    ["Send to your Sources", "sources:write", true],
    ["Compose drafts", "drafts:write", true],
    ["Read your Sources", "sources:read", false],
    ["Prepare posts and replies", "proposals:write", false],
  ]);
  assertEquals(SWITCH_SCOPES, "sources:write drafts:write sources:read proposals:write");
});

Deno.test("MC-09: a token with the series' scopes must carry the one needed; a token with none leaves it to the switch", () => {
  assert(tokenAllows(null, "sources:read") && tokenAllows(["openid", "email"], "proposals:write"));
  assert(tokenAllows(["sources:write", "sources:read"], "sources:read") && !tokenAllows(["sources:write"], "sources:read"));
  assert(switchAllows(DEFAULT_SWITCHES, "drafts:write") && !switchAllows(DEFAULT_SWITCHES, "sources:read"));
  assert(switchAllows(DEFAULT_SWITCHES, "builds:read") && !switchAllows(allOn, "anything:else"));
});

Deno.test("MC-09: what the database answers is read as four booleans; anything missing is its default", () => {
  assertEquals(switchesOf(null), DEFAULT_SWITCHES);
  assertEquals(switchesOf({ sources_read: true, drafts_write: "yes" }), { ...DEFAULT_SWITCHES, sources_read: true });
});

Deno.test("MC-09: before the migration the defaults hold; any other failure is not a yes", async () => {
  const missing = await readSwitches({ rpc: () => Promise.resolve({ data: null, error: { code: "PGRST202" } }) });
  assertEquals(missing, { ok: true, switches: DEFAULT_SWITCHES });
  const broken = await readSwitches({ rpc: () => Promise.resolve({ data: null, error: { code: "57014" } }) });
  assertEquals(broken, { ok: false });
});

Deno.test("MC-09: each refusal names its switch and says where to turn it on", () => {
  for (const s of SWITCHES) {
    const text = errSwitchOff(s.scope);
    assertStringIncludes(text, `${s.label} is off for this tool`);
    assertStringIncludes(text, "under Manage");
  }
});

// -----------------------------------------------------------------------------
// Each switch, turned off, refuses its tools
// -----------------------------------------------------------------------------

for (const s of SWITCHES.filter((x) => x.key !== "proposals_write")) {
  Deno.test(`MC-09: ${s.label} off refuses its tools with a message naming it, before anything is read or written`, async () => {
    const tools = Object.entries(TOOL_SWITCHES).filter(([, needs]) => needs.every((n) => n === s.scope)).map(([t]) => t);
    assert(tools.length > 0);
    for (const tool of tools) {
      const r = await call(tool, off(s.key));
      assertEquals(r.result.isError, true, `${tool} refused`);
      assertEquals(r.text, errSwitchOff(s.scope), `${tool} names ${s.label}`);
      assertEquals(r.tables.length, 0, `${tool} read no table`);
      assertEquals(r.rpcs.length, 0, `${tool} called no function`);
    }
  });

  Deno.test(`MC-09: ${s.label} on: the switch does not refuse`, async () => {
    for (const [tool, needs] of Object.entries(TOOL_SWITCHES).filter(([, n]) => n.includes(s.scope))) {
      const r = await call(tool, allOn);
      assert(!needs.some((n) => r.text === errSwitchOff(n)), `${tool} went on: ${r.text}`);
    }
  });
}

Deno.test("MC-09: a tool that needs one of two switches goes on with either, and is refused with both off", async () => {
  const both = { ...allOn, sources_write: false, drafts_write: false };
  assertEquals((await call("openbuilds_list_drafts", both)).text, errSwitchOff("sources:write"));
  assert((await call("openbuilds_list_drafts", { ...both, drafts_write: true })).text !== errSwitchOff("sources:write"));
  const neither = { ...allOn, drafts_write: false, sources_read: false };
  assertEquals((await call("openbuilds_list_my_work", neither)).text, errSwitchOff("sources:read"));
});

Deno.test("MC-09: tools that need no switch never read the switches", async () => {
  for (const tool of ["openbuilds_whoami", "openbuilds_get_build_format", "openbuilds_check_build"]) {
    const f = fake({ switches: [{ data: { sources_write: false, drafts_write: false, sources_read: false, proposals_write: false } }] });
    await callOn(f, tool, NO_SCOPES);
    assertEquals(f.switchReads(), 0, tool);
  }
});

Deno.test("MC-09: a switch turned off takes effect on the next call", async () => {
  const f = fake({ switches: [{ data: allOn }, { data: off("drafts_write") }] });
  const first = await callOn(f, "openbuilds_preview_draft", NO_SCOPES);
  assert(first.text !== errSwitchOff("drafts:write"), first.text);
  const second = await callOn(f, "openbuilds_preview_draft", NO_SCOPES);
  assertEquals(second.text, errSwitchOff("drafts:write"));
  assertEquals(f.switchReads(), 2);
});

Deno.test("MC-09: the scope on the token and the switch are both needed", async () => {
  const noRead: CallerIdentity = { id: USER, email: null, scopes: ["sources:write", "drafts:write"] };
  const r = await call("openbuilds_list_sources", allOn, noRead);
  assertEquals(r.text, errSwitchOff("sources:read"));
  assertEquals(r.switchReads(), 0, "refused by the token, without a database call");
  const s = await call("openbuilds_list_sources", off("sources_read"), ALL_SCOPES);
  assertEquals(s.text, errSwitchOff("sources:read"));
});

Deno.test("MC-09: switches that cannot be read refuse, and say so", async () => {
  const f = fake({ switches: [{ error: { code: "57014" } }] });
  const r = await callOn(f, "openbuilds_begin_import", NO_SCOPES);
  assertEquals(r.text, ERR_SWITCHES_UNREADABLE);
  assertEquals(f.rpcs.length, 0);
});

Deno.test("MC-09: before the migration, the defaults: send and compose go on, reading Sources is off", async () => {
  const missing = [{ error: { code: "PGRST202" } }];
  const read = fake({ switches: missing });
  assertEquals((await callOn(read, "openbuilds_list_sources", NO_SCOPES)).text, errSwitchOff("sources:read"));
  const send = fake({ switches: missing });
  assert((await callOn(send, "openbuilds_begin_import", NO_SCOPES)).text !== errSwitchOff("sources:write"));
});

// -----------------------------------------------------------------------------
// A token with no scopes, at the door
// -----------------------------------------------------------------------------

Deno.test("MC-09: the refusal of a token with no scopes waits for MCP_REQUIRE_SCOPES", () => {
  assert(!requireScopes(() => undefined));
  assert(!requireScopes(() => "0"));
  assert(requireScopes(() => "1") && requireScopes(() => " TRUE "));
});

Deno.test("MC-09: the step-up answer asks the client to authorise again with the four scopes", async () => {
  const res = reconnectResponse(`${ENDPOINT}/.well-known/oauth-protected-resource`);
  assertEquals(res.status, 403);
  const header = res.headers.get("www-authenticate")!;
  assertStringIncludes(header, 'Bearer error="insufficient_scope"');
  assertStringIncludes(header, `scope="${SWITCH_SCOPES}"`);
  assertStringIncludes(header, `resource_metadata="${ENDPOINT}/.well-known/oauth-protected-resource"`);
  const body = await res.json();
  assertStringIncludes(body.error_description, "Connect the tool again");
  assert(!reconnectResponse('x"y').headers.get("www-authenticate")!.includes('x"y'), "a quote cannot break out");
});
