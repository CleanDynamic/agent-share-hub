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
import { ERR_COMPOSE_NOT_LIVE, ERR_NO_SCOPE, ERR_REVOKED, reviewUrl, scopeAllows, scopesOfClaims } from "./compose.ts";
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

Deno.test("RE-01: a change to a draft made from an output keeps no path in the node, and one made as it happened does as before", async () => {
  const patches = [{ op: "replace", key: "reader-3", step: { kind: "prompt", text: { value: "Ask", source: "quoted", source_ref: { source_id: "s", entry: "notes/one.md" } } } }];
  const sent = async (composed: unknown) => {
    const r = await call("openbuilds_update_draft", { draft_id: DRAFT_ID, base_revision: 1, patches }, { live: true, tables: { composed_drafts: composed }, rpc: () => ({ data: { revision: 2, stale: false, changed: 1 } }) });
    assert(!r.result.isError, r.text);
    return JSON.stringify(r.rpcs.find((c) => c.fn === "update_composed_draft")!.args);
  };
  assert(!(await sent({ approach: "from_output" })).includes("notes/one.md"));
  assertStringIncludes(await sent({ approach: null }), "notes/one.md");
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
