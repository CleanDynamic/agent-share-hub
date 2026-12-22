// =============================================================================
// MC-02 — the import tools on the database functions
// =============================================================================
// Run with the same environment as index.test.ts:
//   SUPABASE_FUNCTION_SLUG=mcp SUPABASE_URL=https://zybdotagjwektucfdkri.supabase.co \
//   SUPABASE_ANON_KEY=test SUPABASE_PUBLISHABLE_KEY=sb_publishable_test \
//   deno test --config supabase/functions/mcp/deno.json --allow-net --allow-env --allow-read supabase/functions/mcp/
//
// index.test.ts runs the tools on its own in-memory copy of these functions
// (MC-15 moved its tests there when the pre-MC-02 path was removed). Here the
// fake database implements the four functions' contract in memory: begin,
// append (same bytes success, different bytes a conflict), seal and lease,
// complete under the lease, duplicates and revisions. What they do in Postgres
// is proved by supabase/tests/mc02-imports.sql and the race script; this file
// proves the edge function calls them right and says the right thing.
//
// It also holds the canary (Part 4): a fake key and a marker string go in, and
// neither comes out in a reply, an error, a log line or a monitor payload, and
// the key never reaches the bucket or a database function's arguments.
// =============================================================================

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { createMcpHandler } from "@modelcontextprotocol/server";

import { buildServer, serveCaller } from "./index.ts";
import type { CallerClient, CallerIdentity } from "./index.ts";
import {
  CHUNK_SIZE_CHARS,
  IMPORT_BURST_RULES,
  IMPORT_LEASE_SECONDS,
  IMPORT_TTL_DAYS,
  MAX_CHUNK_BYTES,
  MAX_CHUNK_CHARS,
  MAX_CHUNKS,
  MAX_FINISH_ATTEMPTS,
  MAX_HELD_IMPORT_BYTES,
  MAX_IMPORTS_PER_DAY,
  MAX_OPEN_IMPORTS,
  MAX_REQUEST_BYTES,
  MAX_SOURCE_ID_CHARS,
  MAX_TOTAL_BYTES,
  MAX_TOTAL_CHARS,
} from "./constants.ts";
import { createMonitor } from "./monitor.ts";
import type { MonitorEnv } from "./monitor.ts";
import { joinRedacted, pipeFailure, sumFindings } from "./pipe.ts";
import { redactSecrets } from "../_shared/redact/index.ts";
import { BUNDLE_FORMAT } from "../_shared/intake/bundle.ts";

const ENDPOINT = "https://zybdotagjwektucfdkri.supabase.co/functions/v1/mcp";
const CALLER: CallerIdentity = { id: "3f6c1e02-9b1a-4f7d-8d02-1c2f5a9e77b4", email: "mel@example.com" };
const NOW = Date.parse("2026-12-18T12:00:00Z");

/** A key the scanner removes, and a line nothing should ever say back. */
const FAKE_KEY = "sk-" + "proj-" + "abc123FAKE".repeat(4);
const MARKER = "MC02-CANARY-7f3e";

function request(method: string, params: Record<string, unknown> = {}): Request {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

async function payloadOf(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (text.startsWith("event:") || text.includes("\ndata: ")) {
    const frames = text.split("\n").filter((l) => l.startsWith("data: "));
    return JSON.parse(frames[frames.length - 1].slice(6));
  }
  return JSON.parse(text);
}

async function sha(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

// -----------------------------------------------------------------------------
// The fake: a bucket that keeps bodies, and the four functions in memory
// -----------------------------------------------------------------------------

interface Chunk {
  sent: string;
  stored: string;
  chars: number;
  bytes: number;
  findings: Array<{ kind: string; count: number }>;
}

interface Imp {
  id: string;
  status: string;
  fingerprint: string | null;
  target_build_id: string | null;
  created_at: string;
  chunks: Map<number, Chunk>;
  expected: number | null;
  lease: string | null;
  lease_live: boolean;
  attempts: number;
  content_hash: string | null;
  reader_id: string | null;
  source_session_id: string | null;
  source_revision: number | null;
  duplicate_of: string | null;
  proposal: unknown;
  error: string | null;
  source_hint: string | null;
  client?: string | null;
}

class World {
  imports = new Map<string, Imp>();
  objects = new Map<string, string>();
  uploads: Array<{ path: string; body: string }> = [];
  rpcs: Array<{ fn: string; args: Record<string, unknown> }> = [];
  rate: "ok" | "limited" | "error" = "ok";
  failComplete: string | null = null;
  /** MC-05: whether import_sources and its two functions are there; the sources kept; raw paths that outlived their time. */
  sourcesLive = false;
  sources = new Map<string, { id: string; revision: number; redacted_path: string; source: Record<string, unknown>; session: string | null }>();
  overdue: string[] = [];
  nextId = 1;

  id(): string {
    return `00000000-0000-4000-8000-${String(this.nextId++).padStart(12, "0")}`;
  }

  only(): Imp {
    return [...this.imports.values()][0];
  }

  err(code: string, details?: Record<string, unknown>) {
    return { data: null, error: { code, message: "raised", details: details ? JSON.stringify(details) : null } };
  }

  rpc(fn: string, a: Record<string, unknown>): { data: unknown; error: unknown } {
    // MC-09: the switches, read on every call that needs one; answered apart from the pipe's own calls.
    if (fn === "connector_switches") return this.err("PGRST202");
    this.rpcs.push({ fn, args: a });
    switch (fn) {
      case "import_rate_hit":
        if (this.rate === "error") return this.err("57014");
        return { data: this.rate === "ok", error: null };
      case "import_begin": {
        const fp = (a._fingerprint as string | null) ?? null;
        if (fp) {
          const live = [...this.imports.values()].find((i) =>
            i.fingerprint === fp && !["claimed", "expired", "duplicate", "failed", "quarantined"].includes(i.status)
          );
          if (live) return { data: { id: live.id, target_build_id: live.target_build_id, created_at: live.created_at, reused: true }, error: null };
        }
        const imp: Imp = {
          id: this.id(), status: "open", fingerprint: fp, target_build_id: (a._target_build_id as string) ?? null,
          created_at: new Date(NOW - 60_000).toISOString(), chunks: new Map(), expected: null, lease: null,
          lease_live: false, attempts: 0, content_hash: null, reader_id: null, source_session_id: null,
          source_revision: null, duplicate_of: null, proposal: null, error: null,
          source_hint: (a._source_hint as string | null) ?? null,
          client: (a._client as string | null) ?? null,
        };
        this.imports.set(imp.id, imp);
        return { data: { id: imp.id, target_build_id: imp.target_build_id, created_at: imp.created_at, reused: false }, error: null };
      }
      case "import_append": {
        const imp = this.imports.get(a._import_id as string);
        if (!imp) return this.err("BGNOF");
        if (!["open", "waiting_for_chunks"].includes(imp.status)) return this.err("BGCLS", { status: imp.status });
        const seq = a._seq as number;
        const prior = imp.chunks.get(seq);
        const totals = () => ({
          chunk_count: imp.chunks.size,
          total_chars: [...imp.chunks.values()].reduce((n, c) => n + c.chars, 0),
          total_bytes: [...imp.chunks.values()].reduce((n, c) => n + c.bytes, 0),
        });
        if (prior) {
          if (prior.sent === a._sent_sha256) return { data: { outcome: "same", ...totals() }, error: null };
          return this.err("BGCNF", { seq });
        }
        const t = totals();
        if (t.total_chars + (a._chars as number) > MAX_TOTAL_CHARS || t.total_bytes + (a._bytes as number) > MAX_TOTAL_BYTES) {
          return this.err("BGTOT", { projected_chars: t.total_chars + (a._chars as number), projected_bytes: t.total_bytes + (a._bytes as number) });
        }
        imp.chunks.set(seq, {
          sent: a._sent_sha256 as string, stored: a._stored_sha256 as string, chars: a._chars as number,
          bytes: a._bytes as number, findings: a._findings as Chunk["findings"],
        });
        return { data: { outcome: "stored", ...totals() }, error: null };
      }
      case "import_seal": {
        const imp = this.imports.get(a._import_id as string);
        if (!imp) return this.err("BGNOF");
        const expected = a._expected_chunks as number;
        if (imp.status === "parsed") return { data: { state: "parsed" }, error: null };
        if (["failed", "duplicate", "expired", "claimed"].includes(imp.status)) return { data: { state: "closed", status: imp.status }, error: null };
        if (imp.status === "quarantined") return { data: { state: "quarantined" }, error: null };
        if (imp.status === "processing" && imp.lease_live) return { data: { state: "busy" }, error: null };
        if (["open", "waiting_for_chunks"].includes(imp.status)) {
          const missing = [];
          for (let s = 1; s <= expected; s++) if (!imp.chunks.has(s)) missing.push(s);
          const extra = [...imp.chunks.keys()].some((s) => s > expected);
          if (missing.length || extra) {
            imp.status = "waiting_for_chunks";
            return { data: { state: "waiting_for_chunks", missing, stored: imp.chunks.size, extra }, error: null };
          }
          imp.status = "sealed";
          imp.expected = expected;
        } else if (imp.expected !== expected) {
          return this.err("BGCNF", { expected: imp.expected });
        }
        if (imp.attempts >= MAX_FINISH_ATTEMPTS) {
          imp.status = "quarantined";
          return { data: { state: "quarantined" }, error: null };
        }
        imp.status = "processing";
        imp.lease = crypto.randomUUID();
        imp.lease_live = true;
        imp.attempts++;
        const manifest = [...imp.chunks.entries()].sort(([x], [y]) => x - y).map(([seq, c]) => ({
          seq, stored_sha256: c.stored, chars: c.chars, bytes: c.bytes, findings: c.findings,
        }));
        return { data: { state: "processing", lease: imp.lease, attempt: imp.attempts, manifest }, error: null };
      }
      case "import_complete": {
        const imp = this.imports.get(a._import_id as string);
        if (!imp) return this.err("BGNOF");
        if (imp.status !== "processing" || imp.lease !== a._lease) return this.err("BGLSE");
        const outcome = a._outcome as string;
        const r = a._result as Record<string, unknown>;
        if (this.failComplete === outcome) return this.err("08006");
        imp.lease = null;
        imp.lease_live = false;
        if (outcome === "waiting_for_chunks") {
          for (const s of r.missing as number[]) imp.chunks.delete(s);
          imp.status = "waiting_for_chunks";
          return { data: { state: "waiting_for_chunks", missing: r.missing }, error: null };
        }
        if (outcome !== "parsed") {
          imp.status = outcome;
          imp.error = (r.error as string) ?? null;
          return { data: { state: outcome }, error: null };
        }
        const source = (r.source_session_id as string | null) ?? null;
        const others = [...this.imports.values()].filter((i) => i.id !== imp.id);
        const twin = source
          ? others.find((i) => i.source_session_id === source && i.reader_id === r.reader_id && i.content_hash === r.content_hash && ["parsed", "claimed"].includes(i.status))
          : others.find((i) => i.content_hash === r.content_hash && i.status === "parsed" && !i.source_session_id);
        imp.content_hash = r.content_hash as string;
        imp.reader_id = r.reader_id as string;
        imp.source_session_id = source;
        if (twin) {
          imp.status = "duplicate";
          imp.duplicate_of = twin.id;
          return { data: { state: "duplicate", twin_id: twin.id, twin_created_at: twin.created_at }, error: null };
        }
        const earlier = source ? others.filter((i) => i.source_session_id === source && i.source_revision !== null) : [];
        imp.source_revision = source ? earlier.length + 1 : null;
        imp.status = "parsed";
        imp.proposal = r.proposal;
        return {
          data: { state: "parsed", source_revision: imp.source_revision, revision_of: earlier.at(-1)?.id ?? null },
          error: null,
        };
      }
      case "import_complete_source": {
        if (!this.sourcesLive) return this.err("PGRST202");
        const src = a._source as Record<string, unknown>;
        if (src.redacted_path !== `${CALLER.id}/sources/${a._import_id}.txt`) return this.err("BGARG");
        const done = this.rpc("import_complete", a);
        this.rpcs.pop();
        if (done.error) return done;
        const answer = done.data as Record<string, unknown>;
        const imp = this.imports.get(a._import_id as string)!;
        if (answer.state === "duplicate") {
          const twinSource = [...this.sources.values()].find((x) => x.redacted_path.includes(answer.twin_id as string)) ??
            [...this.sources.values()].find((x) => x.session !== null && x.session === imp.source_session_id);
          return { data: { ...answer, source_id: twinSource?.id ?? null }, error: null };
        }
        const prior = imp.source_session_id ? [...this.sources.values()].find((x) => x.session === imp.source_session_id) : undefined;
        if (prior) {
          prior.revision = imp.source_revision ?? prior.revision + 1;
          prior.redacted_path = src.redacted_path as string;
          prior.source = src;
          return { data: { ...answer, source_id: prior.id }, error: null };
        }
        const id = this.id();
        this.sources.set(id, { id, revision: imp.source_revision ?? 1, redacted_path: src.redacted_path as string, source: src, session: imp.source_session_id });
        return { data: { ...answer, source_id: id }, error: null };
      }
      case "import_raw_overdue":
        if (!this.sourcesLive) return this.err("PGRST202");
        return { data: this.overdue, error: null };
    }
    return this.err("PGRST202");
  }

  /** The table reads the tools still make: finish's row, a duplicate's twin, the expiry sweep, a target's title. */
  from(table: string) {
    const world = this;
    const q: { op: string; filters: Record<string, unknown> } = { op: "select", filters: {} };
    const answer = () => {
      if (table === "import_sources") {
        return world.sourcesLive ? { data: [], error: null } : { data: null, error: { code: "PGRST205", message: "no table" } };
      }
      if (q.op === "update") return { data: [], error: null };
      if (table === "builds") return { data: { title: "A draft" }, error: null };
      const imp = world.imports.get(q.filters.id as string);
      if (!imp) return { data: null, error: null };
      const total_chars = [...imp.chunks.values()].reduce((n, c) => n + c.chars, 0);
      return {
        data: {
          id: imp.id, status: imp.status, client: imp.client ?? null, source_hint: imp.source_hint, chunk_count: imp.chunks.size, total_chars,
          declared_turns: null, declared_chars: null, reader_id: imp.reader_id, detection_reason: "seen",
          secret_findings: [], error: imp.error, target_build_id: imp.target_build_id, turn_count: 1,
          event_count: 1, node_count: 0, duplicate_of: imp.duplicate_of, created_at: imp.created_at,
        },
        error: null,
      };
    };
    const builder = {
      select: () => builder,
      update: () => {
        q.op = "update";
        return builder;
      },
      eq: (column: string, value: unknown) => {
        q.filters[column] = value;
        return builder;
      },
      in: () => builder,
      lt: () => builder,
      limit: () => builder,
      maybeSingle: () => builder,
      overrideTypes: () => builder,
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(answer()).then(resolve, reject),
    };
    return builder;
  }

  client(): CallerClient {
    const world = this;
    return {
      from: (table: string) => world.from(table),
      rpc: (fn: string, args: Record<string, unknown>) => Promise.resolve(world.rpc(fn, args)),
      storage: {
        from: () => ({
          upload: async (path: string, file: Blob) => {
            const body = await file.text();
            world.uploads.push({ path, body });
            world.objects.set(path, body);
            return { data: { path }, error: null };
          },
          download: (path: string) => {
            const body = world.objects.get(path);
            return Promise.resolve(
              body === undefined ? { data: null, error: { name: "StorageApiError" } } : { data: new Blob([body]), error: null },
            );
          },
          remove: (paths: string[]) => {
            for (const p of paths) world.objects.delete(p);
            return Promise.resolve({ data: [], error: null });
          },
          list: () => Promise.resolve({ data: [], error: null }),
        }),
      },
    } as unknown as CallerClient;
  }
}

interface Said {
  isError: boolean;
  text: string;
  structured: Record<string, unknown> | undefined;
  raw: string;
}

const LOGS: string[] = [];
const POSTS: string[] = [];
const ENV: MonitorEnv = { dsn: "https://k@o1.ingest.sentry.io/1", region: "eu", execution_id: "x", deployment_id: null };

async function tool(world: World, name: string, args: Record<string, unknown>): Promise<Said> {
  const monitor = createMonitor({
    env: ENV,
    transport: (_url, body) => {
      POSTS.push(body);
      return Promise.resolve(200);
    },
    log: (_level, line) => LOGS.push(line),
  });
  const handler = createMcpHandler(() => buildServer(world.client(), CALLER, () => NOW, monitor));
  const payload = await payloadOf(await handler.fetch(request("tools/call", { name, arguments: args })));
  const result = payload.result as { isError?: boolean; content: Array<{ text: string }>; structuredContent?: Record<string, unknown> };
  return {
    isError: result?.isError === true,
    text: result?.content?.map((c) => c.text).join("\n") ?? "",
    structured: result?.structuredContent,
    raw: JSON.stringify(payload),
  };
}

async function begin(world: World, args: Record<string, unknown> = {}): Promise<string> {
  const said = await tool(world, "openbuilds_begin_import", args);
  assert(!said.isError, said.text);
  return said.structured?.import_id as string;
}

const append = (world: World, id: string, seq: number, text: string) =>
  tool(world, "openbuilds_append_chunk", { import_id: id, seq, text });
const finish = (world: World, id: string, expected: number) =>
  tool(world, "openbuilds_finish_import", { import_id: id, expected_chunks: expected });

const TRANSCRIPT = [
  "User: How do I keep the upload from losing the file when the network drops?",
  "",
  "Assistant: Retry with a backoff, and keep the file until the server says it has it.",
  "",
  "User: Here is the key I am using: OPENAI_API_KEY=" + FAKE_KEY + " and " + MARKER,
  "",
  "Assistant: Take the key out of the code and put it in the environment.",
].join("\n");

/** Three chunks split at line boundaries, as the tools ask callers to split. */
function thirds(text: string): string[] {
  const lines = text.split("\n");
  const n = Math.ceil(lines.length / 3);
  return [0, 1, 2].map((i) => lines.slice(i * n, (i + 1) * n).join("\n") + (i < 2 ? "\n" : ""));
}

// -----------------------------------------------------------------------------
// Part 1: begin, append, finish on the database functions
// -----------------------------------------------------------------------------

Deno.test("MC-02: a whole import through the database functions, and the key never stored", async () => {
  const world = new World();
  const id = await begin(world, { client: "claude" });
  const parts = thirds(TRANSCRIPT);
  for (let i = 0; i < parts.length; i++) {
    const said = await append(world, id, i + 1, parts[i]);
    assert(!said.isError, said.text);
  }
  const done = await finish(world, id, 3);
  assert(!done.isError, done.text);
  assertEquals(done.structured?.status, "parsed");
  assertEquals(world.only().status, "parsed");

  // Secrets go before anything is kept: the bucket never held the key.
  for (const upload of world.uploads) assert(!upload.body.includes("abc123FAKE"), `uploaded ${upload.path} with the key`);
  // And no database function was ever handed it, the proposal included.
  assert(!JSON.stringify(world.rpcs).includes("abc123FAKE"), "the key reached a database function");
  // Counted once, though removed in its chunk and the joined text was scanned again.
  assertEquals(done.structured?.secret_findings, [{ kind: "openai_key", count: 1 }]);
  // The rpc calls are the four functions and the burst count, in order.
  assertEquals(
    world.rpcs.map((r) => r.fn),
    // MC-05: begin asks for raw bytes that outlived their time; before the migration the function is not there.
    ["import_rate_hit", "import_raw_overdue", "import_begin", ...[1, 2, 3].flatMap(() => ["import_rate_hit", "import_append"]), "import_rate_hit", "import_seal", "import_complete"],
  );
  // The chunk objects go once the result is written.
  assertEquals(world.objects.size, 0);
});

Deno.test("MC-02: the same chunk again is success and counts nothing; different bytes are a conflict", async () => {
  const world = new World();
  const id = await begin(world);
  await append(world, id, 1, "User: one\n\nAssistant: two");
  const again = await append(world, id, 1, "User: one\n\nAssistant: two");
  assert(!again.isError);
  assertStringIncludes(again.text, "already stored with these exact contents");
  assertEquals(again.structured?.chunks_so_far, 1);

  const changed = await append(world, id, 1, "User: one, changed\n\nAssistant: two");
  assert(changed.isError);
  assertStringIncludes(changed.text, "Chunk 1 was already stored with different content, so it was not replaced.");
  // The object holds the first bytes still.
  assertStringIncludes([...world.objects.values()][0], "User: one\n");
});

Deno.test("MC-02: the database's limits come back in the table's shape, with its numbers", async () => {
  const world = new World();
  const cases: Array<[string, Record<string, unknown> | undefined, string]> = [
    ["BGHLD", { held: 1_990_000, max: MAX_HELD_IMPORT_BYTES }, `Your unfinished imports already hold 1,990,000 bytes; the limit is 2,000,000.`],
    ["BGTOT", { projected_chars: 400_010, projected_bytes: 400_010 }, "This import would reach 400,010 characters; the limit is 400,000."],
    ["BGTOT", { projected_chars: 390_000, projected_bytes: 1_200_090 }, "This import would reach 1,200,090 bytes; the limit is 1,200,000."],
    ["BGCNT", { max: 200 }, "Chunk 4 is past the limit of 200 chunks for one import."],
    ["BGCLS", { status: "sealed" }, "is sealed, so it no longer accepts chunks."],
    ["BGNOF", undefined, "No import with that id belongs to this account."],
    ["XX000", undefined, "Chunk 4 could not be stored. Nothing was changed; resend chunk 4."],
  ];
  for (const [code, details, wording] of cases) {
    const id = await begin(world);
    const original = world.rpc.bind(world);
    world.rpc = (fn, a) => (fn === "import_append" ? world.err(code, details) : original(fn, a));
    const said = await append(world, id, 4, "a chunk");
    world.rpc = original;
    assert(said.isError, code);
    assertStringIncludes(said.text, wording, code);
    // Nothing the database refused is stored.
    assertEquals(world.uploads.length, 0, code);
  }
});

Deno.test("MC-02: a chunk past the bucket's byte limit is refused before anything is recorded, naming bytes", async () => {
  const world = new World();
  const id = await begin(world);
  const wide = "é".repeat(30_000); // 30,000 characters, 60,000 bytes
  const said = await append(world, id, 1, wide);
  assert(said.isError);
  assertStringIncludes(said.text, `Chunk 1 is 60,000 bytes. The limit is ${MAX_CHUNK_BYTES.toLocaleString("en-GB")} bytes.`);
  assert(!world.rpcs.some((r) => r.fn === "import_append"), "nothing was recorded");
});

Deno.test("MC-02: missing chunks leave the import taking chunks; the resend finishes it", async () => {
  const world = new World();
  const id = await begin(world);
  const parts = thirds(TRANSCRIPT);
  await append(world, id, 1, parts[0]);
  await append(world, id, 3, parts[2]);
  const early = await finish(world, id, 3);
  assert(early.isError);
  assertStringIncludes(early.text, "Chunk 2 is missing; 3 were declared.");
  assertEquals(world.only().status, "waiting_for_chunks");

  assert(!(await append(world, id, 2, parts[1])).isError);
  const done = await finish(world, id, 3);
  assert(!done.isError, done.text);
});

Deno.test("MC-02: a stored chunk that changed after it was recorded unseals the import for a resend", async () => {
  const world = new World();
  const id = await begin(world);
  const parts = thirds(TRANSCRIPT);
  for (let i = 0; i < 3; i++) await append(world, id, i + 1, parts[i]);
  const path = [...world.objects.keys()].find((p) => p.endsWith("/2.txt"))!;
  world.objects.set(path, "something else");

  const said = await finish(world, id, 3);
  assert(said.isError);
  assertStringIncludes(said.text, "Chunk 2 is missing; 3 were declared. Resend it with append_chunk");
  assertEquals(world.only().status, "waiting_for_chunks");
  assert(!world.only().chunks.has(2));

  assert(!(await append(world, id, 2, parts[1])).isError);
  assert(!(await finish(world, id, 3)).isError);
});

Deno.test("MC-02: busy, quarantined, sealed with another count, and a lost lease each say so", async () => {
  const world = new World();
  const id = await begin(world);
  await append(world, id, 1, "User: one\n\nAssistant: two");
  const imp = world.only();

  imp.status = "processing";
  imp.lease_live = true;
  imp.expected = 1;
  assertStringIncludes((await finish(world, id, 1)).text, "is already being assembled by another call");

  imp.lease_live = false;
  assertStringIncludes((await finish(world, id, 2)).text, "was finished with 1 chunk, and that list is fixed");

  imp.status = "quarantined";
  assertStringIncludes((await finish(world, id, 1)).text, `could not be finished after ${MAX_FINISH_ATTEMPTS} attempts`);

  // Another finish takes the lease between this one's seal and its result.
  imp.status = "sealed";
  imp.attempts = 0;
  const original = world.rpc.bind(world);
  world.rpc = (fn, a) => (fn === "import_complete" ? world.err("BGLSE") : original(fn, a));
  const lost = await finish(world, id, 1);
  world.rpc = original;
  assertStringIncludes(lost.text, "is already being assembled by another call");
});

Deno.test("MC-02: a finish that fails part way is failed_retryable, and the next finish completes it", async () => {
  const world = new World();
  const id = await begin(world);
  await append(world, id, 1, "User: one\n\nAssistant: two");
  world.failComplete = "parsed";
  const first = await finish(world, id, 1);
  assert(first.isError);
  assertStringIncludes(first.text, "stopped partway. Nothing was lost and nothing was parsed; call openbuilds_finish_import again");
  assertEquals(world.only().status, "failed_retryable");

  world.failComplete = null;
  const second = await finish(world, id, 1);
  assert(!second.isError, second.text);
  assertEquals(world.only().attempts, 2);
});

Deno.test("MC-02: a key split across two chunks leaves no part of itself, whichever half was caught", async () => {
  const world = new World();
  const id = await begin(world);
  const text = `User: the key is OPENAI_API_KEY=${FAKE_KEY} ok\n\nAssistant: noted.`;
  // Split inside the key, after enough of it that the first chunk catches its half alone.
  const at = text.indexOf(FAKE_KEY) + 28;
  await append(world, id, 1, text.slice(0, at));
  await append(world, id, 2, text.slice(at));
  // The first chunk is stored with its half removed. The second half has nothing in its own chunk to recognise it
  // by, so it is stored until finish ("where it can": the server cannot know a fragment is a key until it is joined).
  assert(!world.uploads[0].body.includes("abc123FAKE"), "the first half was stored");
  assert(!(await finish(world, id, 2)).isError);
  assert(!JSON.stringify(world.only().proposal).includes("FAKE"), "a part of the key reached the proposal");
  assertEquals(world.objects.size, 0, "the chunk holding the fragment is removed at finish");
});

Deno.test("MC-02: joinRedacted drops the rest of a key only after a marker", () => {
  assertEquals(joinRedacted(["key=[REDACTED:openai_key]", "abc123rest and more"]), "key=[REDACTED:openai_key] and more");
  assertEquals(joinRedacted(["plain text ", "abc123 stays"]), "plain text abc123 stays");
  assertEquals(joinRedacted(["[REDACTED:openai_key]", "\nnext line"]), "[REDACTED:openai_key]\nnext line");
  assertEquals(sumFindings([{ kind: "a", count: 1 }], [{ kind: "a", count: 2 }, { kind: "b", count: 1 }]), [
    { kind: "a", count: 3 },
    { kind: "b", count: 1 },
  ]);
});

Deno.test("MC-02: pipeFailure reads a code and the DETAIL's numbers, and nothing else", () => {
  const read = pipeFailure({
    code: "BGTOT",
    message: `Failing row contains ${FAKE_KEY}`,
    hint: MARKER,
    details: JSON.stringify({ projected_chars: 5, note: MARKER, status: MARKER, held: -1 }),
  });
  assertEquals(read, { code: "BGTOT", numbers: { projected_chars: 5 }, status: null });
  assertEquals(pipeFailure({ code: "not a code", details: "not json" }), { code: null, numbers: {}, status: null });
});

// -----------------------------------------------------------------------------
// Part 2: the burst limit
// -----------------------------------------------------------------------------

Deno.test("MC-02: past the burst limit a write is refused, and nothing is written", async () => {
  const world = new World();
  const id = await begin(world);
  world.rate = "limited";
  const said = await append(world, id, 1, "User: hi");
  assert(said.isError);
  assertStringIncludes(said.text, `openbuilds_append_chunk was called more than ${IMPORT_BURST_RULES.append.limit} times in the last minute`);
  assert(!world.rpcs.some((r) => r.fn === "import_append"));
  assertEquals(world.uploads.length, 0);

  const opened = await tool(world, "openbuilds_begin_import", {});
  assertStringIncludes(opened.text, `more than ${IMPORT_BURST_RULES.begin.limit} times`);
  const finished = await finish(world, id, 1);
  assertStringIncludes(finished.text, `more than ${IMPORT_BURST_RULES.finish.limit} times`);
});

Deno.test("MC-02: when the limit cannot be counted, a write is refused with a retry, never let through", async () => {
  const world = new World();
  const id = await begin(world);
  world.rate = "error";
  const said = await append(world, id, 1, "User: hi");
  assert(said.isError);
  assertStringIncludes(said.text, "The limit on calls could not be checked, so nothing was changed.");
  assert(!world.rpcs.some((r) => r.fn === "import_append"));
});

Deno.test("MC-02: a request over MAX_REQUEST_BYTES is refused before its JSON is parsed", async () => {
  const world = new World();
  const big = new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: "{" + " ".repeat(MAX_REQUEST_BYTES) + "}",
  });
  const res = await serveCaller(big, world.client(), CALLER, createMonitor({ env: ENV, log: () => {}, transport: () => Promise.resolve(200) }));
  assertEquals(res.status, 413);
  const payload = await res.json();
  assertStringIncludes(JSON.stringify(payload), `the limit is ${MAX_REQUEST_BYTES.toLocaleString("en-GB")} bytes`);
  assertEquals(world.rpcs.length, 0);

  // A declared length over the limit is refused without reading the body.
  const declared = new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(MAX_REQUEST_BYTES + 1) },
    body: "{}",
  });
  assertEquals((await serveCaller(declared, world.client(), CALLER)).status, 413);
});

// -----------------------------------------------------------------------------
// Part 3: duplicates by source
// -----------------------------------------------------------------------------

const ONE_CONVERSATION = Deno.readTextFileSync(
  new URL("../_shared/intake/readers/fixtures/claude-one-conversation.json", import.meta.url),
);

async function sendWhole(world: World, text: string) {
  const id = await begin(world);
  await append(world, id, 1, text);
  return await finish(world, id, 1);
}

Deno.test("MC-02: a session sent again is a duplicate; a later version of it is revision 2", async () => {
  const world = new World();
  const first = await sendWhole(world, ONE_CONVERSATION);
  assert(!first.isError, first.text);
  assertEquals(first.structured?.source_revision, 1);
  const firstImport = [...world.imports.values()][0];
  assertEquals(firstImport.source_session_id, "c1-fixture-0000-4000-8000-000000000001");

  const again = await sendWhole(world, ONE_CONVERSATION);
  assert(again.isError);
  assertStringIncludes(again.text, `is already waiting for review as import ${firstImport.id}`);

  const later = ONE_CONVERSATION.replace("Recipe scaler rounding problems", "Recipe scaler rounding, fixed");
  const second = await sendWhole(world, later);
  assert(!second.isError, second.text);
  assertEquals(second.structured?.source_revision, 2);
  assertStringIncludes(second.text, "**Version**: 2 of a session already sent; the earlier version is kept beside it");
  // The session id is the database's: never said back.
  assert(!second.raw.includes("c1-fixture-0000-4000-8000-000000000001"));
});

Deno.test("MC-02: without a source session id, the redacted text is what makes a duplicate", async () => {
  const world = new World();
  assert(!(await sendWhole(world, TRANSCRIPT)).isError);
  const twin = await sendWhole(world, TRANSCRIPT);
  assert(twin.isError);
  assertStringIncludes(twin.text, "is already waiting for review as import");
  assertEquals([...world.imports.values()][1].status, "duplicate");
});

// -----------------------------------------------------------------------------
// The numbers the migration enforces are the constants
// -----------------------------------------------------------------------------

Deno.test("MC-02: every limit the migration enforces is the constant it names", async () => {
  const sql = await Deno.readTextFile(new URL("../../migrations/20261225120000_mc02_imports_that_hold.sql", import.meta.url));
  const named: Array<[string, number]> = [
    ["MAX_CHUNK_CHARS", MAX_CHUNK_CHARS],
    ["MAX_TOTAL_CHARS", MAX_TOTAL_CHARS],
    ["MAX_CHUNK_BYTES", MAX_CHUNK_BYTES],
    ["MAX_TOTAL_BYTES", MAX_TOTAL_BYTES],
    ["MAX_CHUNKS", MAX_CHUNKS],
    ["MAX_HELD_IMPORT_BYTES", MAX_HELD_IMPORT_BYTES],
    ["IMPORT_LEASE_SECONDS", IMPORT_LEASE_SECONDS],
    ["MAX_FINISH_ATTEMPTS", MAX_FINISH_ATTEMPTS],
    ["MAX_IMPORTS_PER_DAY", MAX_IMPORTS_PER_DAY],
    ["MAX_OPEN_IMPORTS", MAX_OPEN_IMPORTS],
    ["IMPORT_TTL_DAYS", IMPORT_TTL_DAYS],
  ];
  for (const [name, value] of named) {
    // Every `:= <n>;  -- NAME` in the functions, and the header's table.
    const assigned = [...sql.matchAll(new RegExp(`:= (\\d+);\\s+-- ${name}\\b`, "g"))].map((m) => Number(m[1]));
    for (const n of assigned) assertEquals(n, value, `${name} in a function`);
    const header = new RegExp(`${name} (\\d+)\\b`).exec(sql);
    assert(header, `${name} is in the migration's header`);
    assertEquals(Number(header[1]), value, `${name} in the header`);
  }
  // Byte and chunk ceilings also stand as table constraints.
  assertStringIncludes(sql, `bytes         INTEGER     NOT NULL CHECK (bytes BETWEEN 0 AND ${MAX_CHUNK_BYTES})`);
  assertStringIncludes(sql, `CHECK (seq BETWEEN 1 AND ${MAX_CHUNKS})`);
  assertStringIncludes(sql, `CHECK (total_bytes >= 0 AND total_bytes <= ${MAX_TOTAL_BYTES})`);
  assertStringIncludes(sql, `char_length(source_session_id) <= ${MAX_SOURCE_ID_CHARS}`);
  for (const [action, rule] of Object.entries(IMPORT_BURST_RULES)) {
    assertStringIncludes(sql, `WHEN '${action}' THEN ${rule.limit}`);
    assertEquals(rule.windowSeconds, 60);
  }
});

Deno.test("MC-02: the import functions are invoker; only the burst counter is definer, and it names no limit from its caller", async () => {
  const sql = await Deno.readTextFile(new URL("../../migrations/20261225120000_mc02_imports_that_hold.sql", import.meta.url));
  const fns = [...sql.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(([\s\S]*?)\)\s*RETURNS[\s\S]*?\$\$;/g)];
  const definer = fns.filter((m) => /SECURITY DEFINER/.test(m[0])).map((m) => m[1]);
  assertEquals(definer, ["import_rate_hit"]);
  for (const m of fns) assertStringIncludes(m[0], "SET search_path = ''", m[1]);
  // Its only argument is the action.
  assertEquals(fns.find((m) => m[1] === "import_rate_hit")?.[2].trim(), "_action text");
  // And it is not granted to anon or PUBLIC.
  assertStringIncludes(sql, "REVOKE ALL ON FUNCTION public.import_rate_hit(text) FROM PUBLIC, anon;");
});

// -----------------------------------------------------------------------------
// Part 4: the canary
// -----------------------------------------------------------------------------

Deno.test("MC-02 canary: a fake key and a marker go in; neither comes out anywhere", async () => {
  LOGS.length = 0;
  POSTS.length = 0;
  const consoleLines: string[] = [];
  const saved = { error: console.error, warn: console.warn, log: console.log, info: console.info };
  const capture = (...args: unknown[]) => consoleLines.push(args.map(String).join(" "));
  console.error = capture;
  console.warn = capture;
  console.log = capture;
  console.info = capture;

  const replies: string[] = [];
  try {
    const world = new World();
    const id = await begin(world, { fingerprint: MARKER, source_hint: MARKER });
    const parts = thirds(TRANSCRIPT);
    for (let i = 0; i < 3; i++) replies.push((await append(world, id, i + 1, parts[i])).raw);
    // A conflict, a database error carrying the text, a failed result: the paths that write errors and reports.
    replies.push((await append(world, id, 1, parts[0] + MARKER)).raw);
    const original = world.rpc.bind(world);
    world.rpc = (fn, a) =>
      fn === "import_append"
        ? { data: null, error: { code: "23514", message: `Failing row contains ${FAKE_KEY} ${MARKER}`, details: MARKER, hint: FAKE_KEY } }
        : original(fn, a);
    replies.push((await append(world, id, 9, MARKER)).raw);
    world.rpc = original;
    world.failComplete = "parsed";
    replies.push((await finish(world, id, 3)).raw);
    world.failComplete = null;
    replies.push((await finish(world, id, 3)).raw);
    replies.push((await finish(world, id, 3)).raw);

    for (const [where, said] of [
      ["replies and errors", replies.join("\n")],
      ["monitor log lines", LOGS.join("\n")],
      ["monitor payloads", POSTS.join("\n")],
      ["console", consoleLines.join("\n")],
    ]) {
      assert(!said.includes(MARKER), `the marker reached the ${where}`);
      assert(!said.includes("abc123FAKE"), `the key reached the ${where}`);
    }
    assert(LOGS.length > 0 && POSTS.length > 0, "the failure was logged and reported, so the check saw something");
    for (const upload of world.uploads) assert(!upload.body.includes("abc123FAKE"), "the key was stored");
  } finally {
    Object.assign(console, saved);
  }
});

Deno.test("MC-02: redacting a chunk and then the joined text counts a secret once", () => {
  const once = redactSecrets(TRANSCRIPT);
  const twice = redactSecrets(once.text);
  assertEquals(twice.findings, []);
  assertEquals(twice.text, once.text);
});

// -----------------------------------------------------------------------------
// MC-03: what a send says about itself, through the database functions
// -----------------------------------------------------------------------------

Deno.test("MC-03: source_kind and declared_coverage travel from begin to finish and are stored beside the envelope", async () => {
  const world = new World();
  const id = await begin(world, { client: "claude-code", source_kind: "session_log", declared_coverage: "whole", source_hint: "claude-code-jsonl" });
  const opened = world.rpcs.find((r) => r.fn === "import_begin")!;
  assertEquals(opened.args._source_hint, "[openbuilds kind=session_log coverage=whole] claude-code-jsonl");

  const parts = thirds(TRANSCRIPT);
  for (let i = 0; i < 3; i++) assert(!(await append(world, id, i + 1, parts[i])).isError);
  const done = await finish(world, id, 3);
  assert(!done.isError, done.text);

  const expected = {
    source_kind: "session_log",
    declared_coverage: "whole",
    source_coverage: "whole",
    transport_complete: true,
    known_losses: ["secrets_removed"],
  };
  assertEquals(done.structured?.provenance, expected);
  const proposal = world.only().proposal as { provenance: unknown; summary: { source_hint: string | null } };
  assertEquals(proposal.provenance, expected);
  // The reader was given the sender's own hint, never the packed form.
  assertEquals(proposal.summary.source_hint, "claude-code-jsonl");
  assertStringIncludes(done.text, "- **Source**: a session file · whole source, as declared · every chunk arrived");
});

Deno.test("RT-10: a new client is stored as itself, or as unknown with its real id kept until the CHECK takes it", async () => {
  const applied = new World();
  await begin(applied, { client: "gemini-cli" });
  assertEquals(applied.only().client, "gemini-cli");

  const world = new World();
  const original = world.rpc.bind(world);
  world.rpc = (fn, a) => (fn === "import_begin" && a._client === "gemini-cli" ? world.err("23514") : original(fn, a));
  const id = await begin(world, { client: "gemini-cli", source_hint: "chat-share" });
  assertEquals(world.only().client, "unknown");
  assert(!(await append(world, id, 1, TRANSCRIPT)).isError);
  const done = await finish(world, id, 1);
  assert(!done.isError, done.text);
  assertEquals((world.only().proposal as { provenance: { client?: string } }).provenance.client, "gemini-cli");
  assertEquals("client" in (done.structured?.provenance as object), false);

  const odd = new World();
  await begin(odd, { client: "made-up" });
  assertEquals(odd.only().client, "unknown");
});

Deno.test("MC-03: a send that says nothing about itself is recorded as not said, coverage not known", async () => {
  const world = new World();
  const id = await begin(world, { client: "claude" });
  assertEquals(world.rpcs.find((r) => r.fn === "import_begin")!.args._source_hint, null);
  assert(!(await append(world, id, 1, "User: hello\n\nAssistant: hi\n")).isError);
  const done = await finish(world, id, 1);
  assertEquals(done.structured?.provenance, {
    source_kind: null,
    declared_coverage: null,
    source_coverage: "unknown",
    transport_complete: true,
    known_losses: [],
  });
  assertStringIncludes(done.text, "not said how it was obtained · coverage not known");
});

// -----------------------------------------------------------------------------
// MC-05: every send kept as a source
// -----------------------------------------------------------------------------

Deno.test("MC-05: a finished raw send writes its redacted copy and exactly one source, in the result's transaction", async () => {
  const world = new World();
  world.sourcesLive = true;
  const id = await begin(world, { client: "claude-code", source_hint: "build-engine.jsonl", source_kind: "session_log" });
  const parts = thirds(TRANSCRIPT);
  for (let i = 0; i < parts.length; i++) assert(!(await append(world, id, i + 1, parts[i])).isError);
  const done = await finish(world, id, 3);
  assert(!done.isError, done.text);

  // One call writes the result and the source; import_complete alone is never called.
  const fns = world.rpcs.map((r) => r.fn);
  assertEquals(fns.filter((f) => f === "import_complete_source").length, 1);
  assert(!fns.includes("import_complete"));
  assertEquals(world.sources.size, 1);

  // The copy is the joined text with the key removed, at the builder's own sources/{import}.txt.
  const path = `${CALLER.id}/sources/${id}.txt`;
  const copy = world.objects.get(path);
  assert(copy !== undefined, "the redacted copy is kept");
  assert(!copy.includes("abc123FAKE"), "the copy holds no key");
  assertStringIncludes(copy, "[REDACTED:");
  assertStringIncludes(copy, "Retry with a backoff");
  // The chunks are gone; only the copy stays.
  assertEquals([...world.objects.keys()], [path]);

  // What the connector decides, and nothing it should not: no client_id, no findings, no kind (the server's).
  const source = world.rpcs.find((r) => r.fn === "import_complete_source")!.args._source as Record<string, unknown>;
  assertEquals(Object.keys(source).sort(), ["entries", "project_hints", "redacted_path", "title", "tool"]);
  assertEquals(source.tool, "Claude Code");
  assertEquals(source.redacted_path, path);
  assertEquals(source.project_hints, {});
  const [entry] = source.entries as Array<Record<string, unknown>>;
  assertEquals(entry.name, "build-engine.jsonl");
  assertEquals(entry.media_type, "text/plain");
  assertEquals(entry.size, new TextEncoder().encode(copy).length);
  assertEquals(entry.sha256, await sha(copy));
  assert(!JSON.stringify(world.rpcs).includes("abc123FAKE"), "the key reached a database function");
});

Deno.test("MC-05: before the migration the finish keeps no copy, as it did", async () => {
  const world = new World();
  const id = await begin(world, { client: "claude" });
  assert(!(await append(world, id, 1, "User: hello\n\nAssistant: hi\n")).isError);
  const done = await finish(world, id, 1);
  assert(!done.isError, done.text);
  assert(world.rpcs.some((r) => r.fn === "import_complete"));
  assert(!world.rpcs.some((r) => r.fn === "import_complete_source"));
  assertEquals(world.objects.size, 0);
});

Deno.test("MC-05: a resend of the same session is a new revision of the same source; a duplicate keeps no second copy", async () => {
  const world = new World();
  world.sourcesLive = true;
  const original = world.rpc.bind(world);
  // The reader names its session (a Claude.ai export of one conversation does); the fake stands in for it.
  world.rpc = (fn, a) => {
    if (fn === "import_complete" || fn === "import_complete_source") {
      (a._result as Record<string, unknown>).source_session_id = "conv-7";
    }
    return original(fn, a);
  };
  const send = async (text: string) => {
    const id = await begin(world, { client: "claude" });
    assert(!(await append(world, id, 1, text)).isError);
    return { id, said: await finish(world, id, 1) };
  };
  const first = await send("User: first\n\nAssistant: one\n");
  assert(!first.said.isError, first.said.text);
  const second = await send("User: first\n\nAssistant: one, and more\n");
  assert(!second.said.isError, second.said.text);
  assertEquals(world.sources.size, 1, "one source");
  assertEquals([...world.sources.values()][0].revision, 2);
  assertEquals([...world.sources.values()][0].redacted_path, `${CALLER.id}/sources/${second.id}.txt`);
  // Each revision keeps its own copy.
  assert(world.objects.has(`${CALLER.id}/sources/${first.id}.txt`));
  assert(world.objects.has(`${CALLER.id}/sources/${second.id}.txt`));

  const again = await send("User: first\n\nAssistant: one, and more\n");
  assert(again.said.isError);
  assertStringIncludes(again.said.text, "already");
  assertEquals(world.sources.size, 1);
  assert(!world.objects.has(`${CALLER.id}/sources/${again.id}.txt`), "a duplicate's copy is removed");
});

Deno.test("MC-05: a copy that cannot be stored leaves the import to be finished again, and no source", async () => {
  const world = new World();
  world.sourcesLive = true;
  const id = await begin(world, { client: "claude" });
  assert(!(await append(world, id, 1, "User: hello\n\nAssistant: hi\n")).isError);
  const client = world.client.bind(world);
  world.client = () => {
    const c = client() as unknown as { storage: { from: () => Record<string, unknown> } };
    const bucket = c.storage.from();
    const upload = bucket.upload as (path: string, file: Blob) => Promise<unknown>;
    c.storage.from = () => ({
      ...bucket,
      upload: (path: string, file: Blob) =>
        path.includes("/sources/") ? Promise.resolve({ data: null, error: { name: "StorageApiError", statusCode: "413" } }) : upload(path, file),
    });
    return c as unknown as CallerClient;
  };
  const done = await finish(world, id, 1);
  assert(done.isError);
  assertEquals(world.only().status, "failed_retryable");
  assertEquals(world.sources.size, 0);
});

Deno.test("MC-05: begin removes raw bytes that outlived their time and reports how many, by count only", async () => {
  const world = new World();
  world.sourcesLive = true;
  const stale = `${CALLER.id}/00000000-0000-4000-8000-00000000abcd/1.txt`;
  world.objects.set(stale, "User: " + MARKER);
  world.objects.set(`${CALLER.id}/sources/00000000-0000-4000-8000-00000000abcd.txt`, "kept");
  // A path that is not the caller's, or is a source copy, is never removed whatever the function answers.
  world.overdue = [stale, `${CALLER.id}/sources/00000000-0000-4000-8000-00000000abcd.txt`, "someone-else/x/1.txt"];
  LOGS.length = 0;
  POSTS.length = 0;
  await begin(world, { client: "claude" });
  assert(!world.objects.has(stale), "the overdue chunk is gone");
  assert(world.objects.has(`${CALLER.id}/sources/00000000-0000-4000-8000-00000000abcd.txt`), "the copy is kept");
  const line = LOGS.map((l) => JSON.parse(l)).find((l) => l.mcp === "raw_overdue");
  assertEquals(line, { mcp: "raw_overdue", user_id: CALLER.id, overdue: 1, removed: 1, execution_id: "x" });
  assertEquals(POSTS.length, 1);
  assertStringIncludes(POSTS[0], "Raw import chunks outlived their time: 1 found, 1 removed");
  for (const out of [...LOGS, ...POSTS]) assert(!out.includes(MARKER) && !out.includes("/1.txt"), "no content and no path leaves");

  // Nothing overdue: nothing said.
  world.overdue = [];
  LOGS.length = 0;
  await begin(world, { client: "claude" });
  assert(!LOGS.some((l) => l.includes("raw_overdue")));
});

// -----------------------------------------------------------------------------
// MC-15 — pieces held back are said on the review
// -----------------------------------------------------------------------------

const CLAUDE_CODE_FIXTURE = new URL("../_shared/intake/readers/fixtures/claude-code-2.1.353/", import.meta.url);

/** The Claude Code fixture folder as the plugin's bundle document, as the walk sends it. */
async function claudeCodeBundle(): Promise<string> {
  const names: string[] = [];
  const walk = async (dir: URL, prefix: string) => {
    const found: Array<{ name: string; isDirectory: boolean }> = [];
    for await (const entry of Deno.readDir(dir)) found.push(entry);
    for (const entry of found.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isDirectory) await walk(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`);
      else names.push(`${prefix}${entry.name}`);
    }
  };
  await walk(CLAUDE_CODE_FIXTURE, "");
  const entries = await Promise.all(names.map(async (name) => ({
    name,
    media_type: name.endsWith(".jsonl") ? "application/jsonl" : "text/plain",
    text: await Deno.readTextFile(new URL(name, CLAUDE_CODE_FIXTURE)),
  })));
  return JSON.stringify({
    format: BUNDLE_FORMAT,
    version: 1,
    acquisition: { method: "local-exporter", exported_at: "2026-12-18T14:39:00.000Z", producer_version: "openbuilds-local.mjs 1.0.0" },
    selected: ["session.jsonl"],
    entries,
  });
}

Deno.test("MC-15: commands and plans held back are said on the review, headed by their count, and 'kept' only when the source is", async () => {
  const bundle = await claudeCodeBundle();
  const cases: Array<[boolean, string]> = [
    [true, "8 commands and plans aren't shown yet. They're kept with the session's source."],
    [false, "8 commands and plans aren't included."],
  ];
  for (const [live, line] of cases) {
    const world = new World();
    world.sourcesLive = live;
    const id = await begin(world, { client: "claude-code", source_hint: "session_log" });
    let seq = 0;
    for (let at = 0; at < bundle.length; at += CHUNK_SIZE_CHARS) {
      const sent = await append(world, id, ++seq, bundle.slice(at, at + CHUNK_SIZE_CHARS));
      assert(!sent.isError, sent.text);
    }
    const done = await finish(world, id, seq);
    assert(!done.isError, done.text);
    assertEquals(world.only().reader_id, "claude-code");
    const proposal = world.only().proposal as { nodes: Array<{ type: string }>; warnings: Array<{ code: string; message: string }> };
    assertEquals(proposal.warnings.filter((w) => w.code === "piece_kind_not_live"), [{ code: "piece_kind_not_live", message: line }], `sources live: ${live}`);
    assert(proposal.nodes.every((n) => n.type !== "command" && n.type !== "text"), "held out of the proposal until the TR series");
    assertEquals(world.sources.size, live ? 1 : 0, "kept only when MC-05 is there");
  }
});
