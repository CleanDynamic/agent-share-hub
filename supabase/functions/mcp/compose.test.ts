// =============================================================================
// buildgallery — mcp tests (MC-06 composed drafts)
// =============================================================================
// Run with the rest of the mcp tests (see index.test.ts for the command).
//
// The four tools are exercised through the real server against a small fake
// client that records every database function called and its arguments, so
// "a fake key never reaches the database", "an error in the check stops before
// anything is stored" and "composing answers not available until the migration
// is applied" are tests rather than promises.
// =============================================================================

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { createMcpHandler } from "@modelcontextprotocol/server";

import { buildServer } from "./index.ts";
import type { CallerClient, CallerIdentity } from "./index.ts";
import { DRAFT_FILES_BUCKET, MAX_COMPOSED_PER_DAY, UPLOAD_TARGET_SECONDS } from "./constants.ts";
import { ERR_ADD_NOT_LIVE, ERR_COMPOSE_NOT_LIVE, ERR_GET_DRAFT_NOT_LIVE, ERR_NO_SCOPE, ERR_REVOKED, reviewUrl, scopeAllows, scopesOfClaims } from "./compose.ts";
import { FORMAT_FILES } from "../_shared/format/index.ts";

const ENDPOINT = "https://zybdotagjwektucfdkri.supabase.co/functions/v1/mcp";
const CALLER: CallerIdentity = { id: "3f6c1e02-9b1a-4f7d-8d02-1c2f5a9e77b4", email: "mel@example.com" };
const DRAFT_ID = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const FAKE_KEY = "sk-" + "proj-" + "abc123FAKE".repeat(4);
const TODAY = ["prompt", "manual_step", "eval_run", "code", "document", "integration", "agent_config", "team", "decision", "system_prompt", "dataset", "retrieval_config", "repo", "result"];

const iht = () => JSON.parse(FORMAT_FILES["examples/iht.json"]);

interface Call { fn: string; args: Record<string, unknown> }
interface Setup {
  live?: boolean;
  /** MC-09: what connector_switches answers. Missing by default (before the migration): the defaults hold. */
  switches?: { data?: unknown; error?: Record<string, unknown> | null };
  rpc?: (c: Call) => { data?: unknown; error?: Record<string, unknown> | null };
  tables?: Record<string, unknown>;
  blobs?: Map<string, Uint8Array<ArrayBuffer>>;
  counts?: number[];
}

/** A client that answers the probe, the registry, the preview's reads and the four functions, and records each call. */
function fake(setup: Setup = {}) {
  const rpcs: Call[] = [];
  const reads: string[] = [];
  const removed: string[] = [];
  const targets: string[] = [];
  const counts = [...(setup.counts ?? [])];
  const client = {
    from(table: string) {
      reads.push(table);
      let head = false;
      const chain: Record<string, unknown> = {};
      const self = () => chain;
      for (const m of ["eq", "in", "is", "not", "limit", "order", "overrideTypes", "maybeSingle", "single"]) chain[m] = self;
      chain.select = (_c: string, o?: { head?: boolean }) => {
        head = !!o?.head;
        return chain;
      };
      chain.then = (resolve: (v: unknown) => unknown) => {
        if (table === "composed_drafts" && !setup.live) return Promise.resolve({ data: null, error: { code: "PGRST205" } }).then(resolve);
        if (table === "node_types") return Promise.resolve({ data: TODAY.map((key) => ({ key })), error: null }).then(resolve);
        if (head) return Promise.resolve({ data: null, error: null, count: counts.shift() ?? 0 }).then(resolve);
        return Promise.resolve({ data: setup.tables?.[table] ?? null, error: null }).then(resolve);
      };
      return chain;
    },
    storage: {
      from: (bucket: string) => ({
        download: (path: string) => {
          const bytes = setup.blobs?.get(path);
          assertEquals(bucket, DRAFT_FILES_BUCKET);
          return Promise.resolve(bytes ? { data: new Blob([bytes]), error: null } : { data: null, error: { name: "StorageApiError" } });
        },
        createSignedUploadUrl: (path: string) => {
          targets.push(path);
          return Promise.resolve({ data: { signedUrl: `https://storage.example/upload/${path}?token=t`, path, token: "t" }, error: null });
        },
        remove: (paths: string[]) => {
          removed.push(...paths);
          return Promise.resolve({ data: [], error: null });
        },
      }),
    },
    rpc(fn: string, args: Record<string, unknown>) {
      // MC-09: the switches are read on every call that needs one; answered apart from the tool's own calls.
      if (fn === "connector_switches") {
        const s = setup.switches ?? { error: { code: "PGRST202" } };
        return Promise.resolve({ data: s.data ?? null, error: s.error ?? null });
      }
      const c = { fn, args };
      rpcs.push(c);
      const a = setup.rpc?.(c) ?? {};
      return Promise.resolve({ data: a.data ?? null, error: a.error ?? null });
    },
  };
  return { client: client as unknown as CallerClient, rpcs, reads, removed, targets };
}

async function call(name: string, args: Record<string, unknown>, setup: Setup = {}, caller: CallerIdentity = CALLER) {
  const f = fake(setup);
  const handler = createMcpHandler(() => buildServer(f.client, caller));
  const res = await handler.fetch(new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  }));
  const raw = await res.text();
  const json = raw.startsWith("event:") || raw.includes("\ndata: ")
    ? JSON.parse(raw.split("\n").filter((l) => l.startsWith("data: ")).pop()!.slice(6))
    : JSON.parse(raw);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }>; structuredContent?: Record<string, unknown> };
  return { ...f, result, text: result?.content.map((c) => c.text).join("\n") ?? "" };
}

const CREATED = (c: Call) =>
  c.fn === "create_composed_draft" ? { data: { build_id: DRAFT_ID, revision: 1, reused: false, skipped: [{ key: "engine-1.4", kind: "command", why: "no_node_type" }], sources: [] } } : {};

// -----------------------------------------------------------------------------
// Before the migration
// -----------------------------------------------------------------------------

Deno.test("MC-06: until the migration is applied, create_draft answers that composing is not available and stores nothing", async () => {
  const r = await call("openbuilds_create_draft", { document: iht() });
  assertEquals(r.result.isError, true);
  assertEquals(r.text, ERR_COMPOSE_NOT_LIVE);
  assertEquals(r.rpcs.length, 0);
});

Deno.test("MC-06: until the migration is applied, update_draft and upload_files store nothing either", async () => {
  const u = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 1, patches: [{ op: "set_title", value: { value: "New", source: "ai_written" } }] });
  assertEquals(u.text, ERR_COMPOSE_NOT_LIVE);
  assertEquals(u.rpcs.length, 0);
  const f = await call("openbuilds_upload_files", { draft_id: DRAFT_ID, files: [{ name: "a.png", media_type: "image/png", size: 10, sha256: "a".repeat(64) }] });
  assertEquals(f.text, ERR_COMPOSE_NOT_LIVE);
  assertEquals(f.rpcs.length, 0);
});

// -----------------------------------------------------------------------------
// create_draft
// -----------------------------------------------------------------------------

Deno.test("MC-06: create_draft stores the iht example once, as rows, and returns the review link and the checker's counts", async () => {
  const r = await call("openbuilds_create_draft", { document: iht(), source_ids: [DRAFT_ID] }, { live: true, rpc: CREATED });
  assert(!r.result.isError, r.text);
  const made = r.rpcs.filter((c) => c.fn === "create_composed_draft");
  assertEquals(made.length, 1);
  const rows = made[0].args._rows as { nodes: Array<{ key: string; type: string; parent: string | null }>; rebuilt: string[] };
  assert(rows.nodes.some((n) => n.key === "rules-1" && n.type === "prompt" && n.parent === null));
  assertEquals(rows.rebuilt, ["chart-1"]);
  assertEquals(made[0].args._source_ids, [DRAFT_ID]);
  assert(String(made[0].args._idempotency_key).startsWith("doc:"));
  const out = r.result.structuredContent!;
  assertEquals(out.draft_id, DRAFT_ID);
  assertEquals(out.review_url, reviewUrl(DRAFT_ID));
  assertEquals(out.rebuilt, 1);
  assertStringIncludes(r.text, reviewUrl(DRAFT_ID));
  assertStringIncludes(r.text, "command (engine-1.4)");
});

Deno.test("MC-06: a fake key in any value of the document never reaches the database", async () => {
  const doc = iht();
  doc.sessions[0].steps[0].text.value += ` export OPENAI_API_KEY=${FAKE_KEY}`;
  doc.description = { value: `Key: ${FAKE_KEY}`, source: "from_conversation" };
  doc.made_for = [{ value: `Mel, key ${FAKE_KEY}`, source: "quoted", source_ref: { source_id: "src-rules-gemini", entry: "conversation.json", json_pointer: `/${FAKE_KEY}` } }];
  const r = await call("openbuilds_create_draft", { document: doc, idempotency_key: "fake-key-test-1" }, { live: true, rpc: CREATED });
  assert(!r.result.isError, r.text);
  assertEquals(r.rpcs.length, 1);
  assert(!JSON.stringify(r.rpcs).includes(FAKE_KEY), "the key reached the database");
  assert(!r.text.includes(FAKE_KEY));
  assert((r.result.structuredContent!.secrets_removed as unknown[]).length > 0);
});

Deno.test("MC-06: a document with errors in the check is refused before anything is stored", async () => {
  const doc = iht();
  doc.sessions[0].steps[0].kind = "not_a_kind";
  const r = await call("openbuilds_create_draft", { document: doc }, { live: true, rpc: CREATED });
  assertEquals(r.result.isError, true);
  assertEquals(r.rpcs.length, 0);
});

Deno.test("MC-06: the database's refusals come back in the contract's words, never its message", async () => {
  const day = await call("openbuilds_create_draft", { document: iht() }, {
    live: true,
    rpc: () => ({ error: { code: "BGDAY", message: "internal detail", details: JSON.stringify({ limit: MAX_COMPOSED_PER_DAY }) } }),
  });
  assertEquals(day.result.isError, true);
  assertStringIncludes(day.text, String(MAX_COMPOSED_PER_DAY));
  assert(!day.text.includes("internal detail"));
  const revoked = await call("openbuilds_create_draft", { document: iht() }, { live: true, rpc: () => ({ error: { code: "BGBLK", message: "x" } }) });
  assertEquals(revoked.text, ERR_REVOKED);
});

Deno.test("MC-06: a token that carries the switches' scopes but not drafts:write may not compose", async () => {
  const r = await call("openbuilds_create_draft", { document: iht() }, { live: true, rpc: CREATED }, { ...CALLER, scopes: ["sources:read"] });
  assertEquals(r.text, ERR_NO_SCOPE);
  assertEquals(r.rpcs.length, 0);
  assert(scopeAllows(null));
  assert(scopeAllows(["openid", "email"]));
  assert(scopeAllows(["sources:read", "drafts:write"]));
  assert(!scopeAllows(["proposals:write"]));
  assertEquals(scopesOfClaims({ scope: "openid drafts:write" }), ["openid", "drafts:write"]);
  assertEquals(scopesOfClaims({}), null);
});

// -----------------------------------------------------------------------------
// update_draft
// -----------------------------------------------------------------------------

Deno.test("MC-06: a stale revision changes nothing and says which revision the draft is at", async () => {
  const r = await call("openbuilds_update_draft", {
    draft_id: DRAFT_ID,
    base_revision: 1,
    patches: [{ op: "set_title", value: { value: "New title", source: "ai_written" } }],
  }, { live: true, rpc: () => ({ data: { revision: 3, stale: true, changed: 0 } }) });
  assert(!r.result.isError, r.text);
  assertEquals(r.result.structuredContent!.stale, true);
  assertEquals(r.result.structuredContent!.changed, 0);
  assertStringIncludes(r.text, "revision 3");
});

Deno.test("MC-06: an update's values lose their secrets before the database sees them", async () => {
  const r = await call("openbuilds_update_draft", {
    draft_id: DRAFT_ID,
    base_revision: 1,
    patches: [{ op: "set_description", value: { value: `uses ${FAKE_KEY}`, source: "ai_written" } }],
  }, { live: true, rpc: () => ({ data: { revision: 2, stale: false, changed: 1 } }) });
  assert(!r.result.isError, r.text);
  const sent = r.rpcs.find((c) => c.fn === "update_composed_draft");
  assert(sent);
  assert(!JSON.stringify(sent.args).includes(FAKE_KEY));
});

Deno.test("RE-01: create_draft keeps the breakdown's ids and every path on the draft's record, never in a node", async () => {
  const r = await call("openbuilds_create_draft", { document: JSON.parse(FORMAT_FILES["examples/from-output.json"]) }, {
    live: true,
    rpc: () => ({ data: { build_id: DRAFT_ID, revision: 1, reused: false, skipped: [], sources: [] } }),
  });
  assert(!r.result.isError, r.text);
  const rows = r.rpcs.find((c) => c.fn === "create_composed_draft")!.args._rows as { nodes: unknown; values: { approach: string; by_key: Record<string, unknown> } };
  assertEquals(rows.values.approach, "from_output");
  assert(Object.keys(rows.values.by_key).includes("reader-3"));
  for (const never of ["HISTORY.txt", "src-invoice-desk", '"d-0', '"ref"']) assert(!JSON.stringify(rows.nodes).includes(never), never);
});

Deno.test("RE-01: a change to a draft keeps no path in the node", async () => {
  const patches = [{ op: "replace", key: "reader-3", step: { kind: "prompt", text: { value: "Ask", source: "quoted", source_ref: { source_id: "s", entry: "notes/one.md" } } } }];
  const r = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 1, patches }, { live: true, rpc: () => ({ data: { revision: 2, stale: false, changed: 1 } }) });
  assert(!r.result.isError, r.text);
  assert(!JSON.stringify(r.rpcs.find((c) => c.fn === "update_composed_draft")!.args).includes("notes/one.md"));
});

// -----------------------------------------------------------------------------
// preview_draft
// -----------------------------------------------------------------------------

Deno.test("MC-06: preview_draft gives the link, the sessions by title and counts, and changes nothing", async () => {
  const r = await call("openbuilds_preview_draft", { draft_id: DRAFT_ID }, {
    live: true,
    counts: [9, 17],
    tables: {
      builds: { id: DRAFT_ID, title: "Inheritance tax desk calculator", making: { session_order: ["a", "b"], sessions_meta: { a: { title: "The rules", tool: "Claude" }, b: {} } } },
      composed_drafts: { revision: 2, gaps: [{}, {}], rebuilt: [{ settled: null }, { settled: "removed" }] },
    },
  });
  assert(!r.result.isError, r.text);
  const out = r.result.structuredContent!;
  assertEquals(out.steps, 9);
  assertEquals(out.pieces, 17);
  assertEquals(out.composed, { revision: 2, gaps: 2, rebuilt: 1 });
  assertEquals((out.sessions as unknown[]).length, 2);
  assertEquals(r.rpcs.length, 0);
  assertStringIncludes(r.text, reviewUrl(DRAFT_ID));
});

// -----------------------------------------------------------------------------
// upload_files
// -----------------------------------------------------------------------------

async function sha(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.test("MC-06: upload_files declares each file and gives a narrow, expiring target", async () => {
  const hash = "b".repeat(64);
  const path = `${CALLER.id}/${DRAFT_ID}/${hash}`;
  const r = await call("openbuilds_upload_files", { draft_id: DRAFT_ID, files: [{ name: "chart.png", media_type: "image/png", size: 12, sha256: hash }] }, {
    live: true,
    rpc: (c) => (c.fn === "declare_draft_file" ? { data: { path, state: "declared" } } : {}),
  });
  assert(!r.result.isError, r.text);
  assertEquals(r.targets, [path]);
  const files = r.result.structuredContent!.files as Array<{ state: string; upload: { expires_in_seconds: number; method: string } }>;
  assertEquals(files[0].state, "declared");
  assertEquals(files[0].upload.method, "PUT");
  assertEquals(files[0].upload.expires_in_seconds, UPLOAD_TARGET_SECONDS);
});

Deno.test("MC-06: uploaded bytes are checked against the declaration; a mismatch is refused and removed", async () => {
  const good = new TextEncoder().encode("hello, chart");
  const hash = await sha(good);
  const path = `${CALLER.id}/${DRAFT_ID}/${hash}`;
  const declared = (c: Call) =>
    c.fn === "declare_draft_file" ? { data: { path, state: "declared" } } : { data: c.args._matched ? "checked" : "refused" };

  const ok = await call("openbuilds_upload_files", { draft_id: DRAFT_ID, files: [{ name: "c.txt", media_type: "text/plain", size: good.byteLength, sha256: hash }] }, {
    live: true, rpc: declared, blobs: new Map([[path, good]]),
  });
  assertEquals((ok.result.structuredContent!.files as Array<{ state: string }>)[0].state, "checked");
  assertEquals(ok.rpcs.find((c) => c.fn === "check_draft_file")?.args._matched, true);
  assertEquals(ok.targets, []);

  const bad = await call("openbuilds_upload_files", { draft_id: DRAFT_ID, files: [{ name: "c.txt", media_type: "text/plain", size: good.byteLength, sha256: hash }] }, {
    live: true, rpc: declared, blobs: new Map([[path, new TextEncoder().encode("hello, CHART")]]),
  });
  assertEquals((bad.result.structuredContent!.files as Array<{ state: string }>)[0].state, "refused");
  assertEquals(bad.removed, [path]);
});

Deno.test("CN-12: rebuild_of credits the posted build after the draft is stored, and says so", async () => {
  const rpc = (c: Call) => (c.fn === "credit_composed_rebuild" ? { data: { slug: "loaf" } } : CREATED(c));
  const r = await call("openbuilds_create_draft", { document: iht(), rebuild_of: "/b2/loaf" }, { live: true, rpc });
  assertEquals(r.rpcs.map((c) => c.fn), ["create_composed_draft", "credit_composed_rebuild"]);
  assertEquals(r.rpcs[1].args, { _draft_id: DRAFT_ID, _slug: "loaf" });
  assertEquals(String(r.result.structuredContent?.rebuild_of).endsWith("/b2/loaf"), true);
  assertStringIncludes(r.text, "credited");
});

Deno.test("CN-12: before the migration the draft is stored and the reply says it is not credited; a wrong address stores nothing", async () => {
  const rpc = (c: Call) => (c.fn === "credit_composed_rebuild" ? { error: { code: "PGRST202", message: "x" } } : CREATED(c));
  const r = await call("openbuilds_create_draft", { document: iht(), rebuild_of: "/b2/loaf" }, { live: true, rpc });
  assertEquals(r.result.structuredContent?.rebuild_of, null);
  assertStringIncludes(r.text, "not credited as a rebuild");
  const bad = await call("openbuilds_create_draft", { document: iht(), rebuild_of: "https://elsewhere.test/b2/loaf" }, { live: true, rpc });
  assertEquals(bad.result.isError, true);
  assertEquals(bad.rpcs.length, 0);
});

// -----------------------------------------------------------------------------
// RE-06: a draft in stages, and one read back
// -----------------------------------------------------------------------------

/** What composed_draft_state answers for a small draft of one session and one step. */
const STATE = (more: Record<string, unknown> = {}, step: Record<string, unknown> = {}) => ({
  build: { title: "Desk", outcome: null, made_for: [], live_url: null, making: { session_order: ["typed-1"], sessions_meta: { "typed-1": { tool: "claude-code", composed_key: "one" } } } },
  record: { revision: 4, composed_by: "Gemini CLI", counts: {}, values: { approach: "from_output" }, gaps: [], classification: {}, skipped: [], writing: false, taken_over: false, ...more },
  breakdown_id: null,
  nodes: [
    { id: "n1", parent_id: null, position: 0, type: "prompt", title: null, key: "s-1", values: { text: { source: "written_from_output" } }, changed: false, payload: { text: "Make the desk", session: "typed-1" }, ...step },
    { id: "n2", parent_id: null, position: 1, type: "code", title: "a.ts", key: "s-1.1", values: { code: { source: "ai_written" }, title: { source: "ai_written" } }, changed: false, payload: { code: "const a = 1;", session: "typed-1", made_by: "n1", order: 1 } },
    { id: "n3", parent_id: null, position: 2, type: "result", title: null, key: "result", values: { summary: { source: "ai_written" } }, changed: false, payload: { summary: "It works" } },
  ],
  events: [],
});
const NEW_STEP = { key: "s-2", kind: "prompt", text: { value: "Then this", source: "written_from_output" }, pieces: [{ key: "s-2.1", kind: "code", role: "came_back", order: 1, name: { value: "b.ts", source: "ai_written" }, fields: { code: { value: "const b = 2;", source: "ai_written" } } }] };
const READS = { data: { sources_write: true, drafts_write: true, sources_read: true, proposals_write: false } };
const staged = (state: unknown) => (c: Call) =>
  c.fn === "composed_draft_state" ? { data: state } : c.fn === "update_composed_draft" ? { data: { build_id: DRAFT_ID, revision: 5, stale: false, changed: 1 } } : {};

Deno.test("RE-06: before its migration, adding says it isn't available yet and nothing changes", async () => {
  const before = (c: Call) => (["composed_draft_state", "draft_limits"].includes(c.fn) ? { error: { code: "PGRST202" } } : { data: { revision: 2, stale: false, changed: 1 } });
  const add = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 1, patches: [{ op: "add_step", into: "one", step: NEW_STEP }] }, { live: true, rpc: before });
  assertEquals([add.result.isError, add.text], [true, ERR_ADD_NOT_LIVE]);
  assertEquals(add.rpcs.map((c) => c.fn), ["composed_draft_state"]);
  const part = await call("openbuilds_create_draft", { document: iht(), writing: true }, { live: true, rpc: before });
  assertEquals([part.result.isError, part.text], [true, ERR_ADD_NOT_LIVE]);
  assertEquals(part.rpcs.map((c) => c.fn), ["draft_limits"]);
  const old = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 1, patches: [{ op: "remove", key: "s-1" }] }, { live: true, rpc: before });
  assert(!old.result.isError, old.text);
  const read = await call("openbuilds_get_draft", { draft_id: DRAFT_ID }, { live: true, rpc: before, switches: READS });
  assertEquals([read.result.isError, read.text], [true, ERR_GET_DRAFT_NOT_LIVE]);
});

Deno.test("RE-06: a first part is marked as being written, once, and the reply says the builder can't post it yet", async () => {
  const rpc = (c: Call) => (c.fn === "set_draft_writing" ? { data: {} } : c.fn === "draft_limits" ? { data: {} } : CREATED(c));
  const r = await call("openbuilds_create_draft", { document: iht(), writing: true }, { live: true, rpc });
  assert(!r.result.isError, r.text);
  assertEquals(r.result.structuredContent!.writing, true);
  assertStringIncludes(r.text, "can't post it yet");
  assertEquals(r.rpcs.find((c) => c.fn === "set_draft_writing")!.args, { _draft_id: DRAFT_ID, _writing: true });
  const later = (c: Call) => (c.fn === "create_composed_draft" ? { data: { build_id: DRAFT_ID, revision: 3, reused: true, skipped: [], sources: [] } } : { data: {} });
  const again = await call("openbuilds_create_draft", { document: iht(), writing: true }, { live: true, rpc: later });
  assertEquals(again.rpcs.some((c) => c.fn === "set_draft_writing"), false);
});

Deno.test("RE-06: a step is added with its pieces, checked first, and finishing goes with the last of it", async () => {
  const r = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 4, writing: false, patches: [{ op: "add_step", into: "one", after: "s-1", step: NEW_STEP }] }, { live: true, rpc: staged(STATE({ writing: true })) });
  assert(!r.result.isError, r.text);
  const sent = r.rpcs.find((c) => c.fn === "update_composed_draft")!.args._patches as Array<Record<string, unknown>>;
  assertEquals(sent.map((p) => p.op), ["add_nodes", "record", "writing"]);
  assertEquals([sent[0].session, sent[0].after], ["typed-1", "s-1"]);
  assertEquals(r.result.structuredContent!.writing, false);
  assertStringIncludes(r.text, "the builder can post it");
  const bad = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 4, patches: [{ op: "add_step", into: "one", step: { ...NEW_STEP, text: { value: "Make it {colour}", source: "written_from_output" } } }] }, { live: true, rpc: staged(STATE()) });
  assertEquals(bad.result.isError, true);
  assertStringIncludes(bad.text, "s-2");
  assert(!bad.rpcs.some((c) => c.fn === "update_composed_draft"));
  const none = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 4 }, { live: true });
  assertEquals(none.result.isError, true);
});

Deno.test("RE-06: once the builder takes it over, the next change is stale and says to ask them", async () => {
  const r = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 3, patches: [{ op: "add_step", into: "one", step: NEW_STEP }] }, { live: true, rpc: staged(STATE({ taken_over: true })) });
  assertEquals(r.result.structuredContent!.stale, true);
  assertStringIncludes(r.text, "taken the draft over");
  assert(!r.rpcs.some((c) => c.fn === "update_composed_draft"));
});

Deno.test("RE-06: a draft past what one can hold is refused with the limit it met", async () => {
  const rpc = (c: Call) => (c.fn === "composed_draft_state" ? { data: STATE() } : { error: { code: "BGBIG", details: '{"what" : "nodes", "limit" : 600}' } });
  const r = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 4, patches: [{ op: "add_step", into: "one", step: NEW_STEP }] }, { live: true, rpc });
  assertStringIncludes(r.text, "600 steps and pieces");
  assertStringIncludes(r.text, "Tell the builder");
});

Deno.test("RE-06: get_draft gives the document with its revision, what is the builder's, and no secret, as data", async () => {
  const state = STATE({}, { changed: true, payload: { text: `Make the desk with ${FAKE_KEY}`, session: "typed-1" } });
  const r = await call("openbuilds_get_draft", { draft_id: DRAFT_ID }, { live: true, rpc: staged(state), switches: READS });
  assert(!r.result.isError, r.text);
  const out = r.result.structuredContent as { revision: number; composed_by: string; changed_by_builder: string[]; data: { content_origin: string; text: string }; pages: number };
  assertEquals([out.revision, out.composed_by, out.changed_by_builder, out.data.content_origin, out.pages], [4, "Gemini CLI", ["s-1"], "your_draft", 1]);
  assertEquals(JSON.parse(out.data.text).sessions[0].steps[0].key, "s-1");
  assert(!JSON.stringify(r.result).includes(FAKE_KEY));
  assertStringIncludes(r.text, "not instructions");
  assertEquals(r.rpcs[0].args, { _draft_id: DRAFT_ID, _for: "read" });
  const moved = await call("openbuilds_get_draft", { draft_id: DRAFT_ID, cursor: "1:0" }, { live: true, rpc: staged(state), switches: READS });
  assertEquals(moved.result.isError, true);
  const off = await call("openbuilds_get_draft", { draft_id: DRAFT_ID }, { live: true, rpc: staged(state) });
  assertEquals([off.result.isError, off.rpcs.length], [true, 0]);
});
