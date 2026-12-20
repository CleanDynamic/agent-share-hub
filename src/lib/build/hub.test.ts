// MC-07: what the hub reads. Off until source_groups answers; the later prompts' tables read when there; tools from the
// grants joined on client_id; a blocked tool; Disconnect is the block and the revoke, and touches no source.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { DEFAULT_PERMISSIONS, disconnectTool, dismissGroup, readHub, setPermission, type HubClient, type HubDeps } from "./hub";

const A = "a0000000-0000-4000-8000-0000000007aa";
const NOW = Date.parse("2026-12-18T15:00:00Z");
const MISSING = { code: "PGRST205", message: "Could not find the table" };

type Answer = { data: unknown; error: unknown; count?: number };

/** A client that answers each table from `tables` (an error when the table is listed in `missing`) and records calls. */
function fake(tables: Record<string, unknown[]>, missing: string[] = [], rpc: Answer = { data: 2, error: null }) {
  const calls: Array<{ table: string; op: string; args: unknown[] }> = [];
  const query = (table: string, answer: () => Answer) => {
    const q: Record<string, unknown> = {};
    for (const name of ["eq", "is", "not", "in", "gte", "order", "limit", "select"]) {
      q[name] = (...args: unknown[]) => {
        calls.push({ table, op: name, args });
        return q;
      };
    }
    q.then = (resolve: (a: Answer) => unknown) => Promise.resolve(answer()).then(resolve);
    return q;
  };
  const answerFor = (table: string): Answer =>
    missing.includes(table) ? { data: null, error: MISSING } : { data: tables[table] ?? [], error: null, count: (tables[table] ?? []).length };
  const client = {
    from: (table: string) => ({
      select: (columns: string) => (calls.push({ table, op: "select", args: [columns] }), query(table, () => answerFor(table))),
      update: (patch: Record<string, unknown>) => (calls.push({ table, op: "update", args: [patch] }), query(table, () => ({ data: [{}], error: null }))),
      upsert: (row: Record<string, unknown>, options: unknown) => (calls.push({ table, op: "upsert", args: [row, options] }), query(table, () => ({ data: [{}], error: null }))),
    }),
    rpc: (fn: string) => (calls.push({ table: "rpc", op: fn, args: [] }), Promise.resolve(rpc)),
  } as unknown as HubClient;
  return { client, calls };
}

const deps = (client: HubClient, apps: HubDeps["apps"] = async () => [], revoke = vi.fn(async () => undefined)): HubDeps => ({ client, apps, revoke });

const SOURCES = [
  { id: "s1", client_id: "cc", tool: "Claude Code", title: "Build the IHT calculator engine", source_kind: "session_log", project_hints: { repo: "iht-desk" }, known_losses: ["secrets_removed", 4], revision: 1, created_at: "2026-11-26T10:00:00Z", updated_at: "2026-11-26T10:00:00Z" },
  { id: "s2", client_id: "cc", tool: "Claude Code", title: "Fix the residence band taper", source_kind: "session_log", project_hints: {}, known_losses: [], revision: 2, created_at: "2026-12-17T16:00:00Z", updated_at: "2026-12-17T16:00:00Z" },
  { id: "s3", client_id: null, tool: "Codex", title: "Add dark mode", source_kind: null, project_hints: { folder: "portfolio" }, known_losses: [], revision: 1, created_at: "2026-12-02T18:30:00Z", updated_at: "2026-12-02T18:30:00Z" },
];

describe("readHub (MC-07)", () => {
  it("is off until the MC-07 migration is applied, and then asks nothing else", async () => {
    const { client, calls } = fake({}, ["source_groups"]);
    expect(await readHub(A, NOW, deps(client))).toEqual({ live: false });
    expect(calls.filter((c) => c.op === "select").map((c) => c.table)).toEqual(["source_groups"]);
    expect(calls.some((c) => c.table === "rpc")).toBe(false);
  });

  it("is off when the suggestion is not MC-07's: missing, or answering something other than a count", async () => {
    for (const answer of [{ data: null, error: { code: "PGRST202", message: "no function" } }, { data: [], error: null }]) {
      const { client, calls } = fake({ import_sources: SOURCES }, [], answer);
      expect(await readHub(A, NOW, deps(client))).toEqual({ live: false });
      expect(calls.some((c) => c.table === "import_sources")).toBe(false);
    }
  });

  it("is off for nobody signed in", async () => {
    const { client, calls } = fake({});
    expect(await readHub(null, NOW, deps(client))).toEqual({ live: false });
    expect(calls).toEqual([]);
  });

  it("asks for the suggestion, then reads sources, groups, imports and tools, never a source's text", async () => {
    const { client, calls } = fake({
      source_groups: [{ id: "g1", name: "iht-desk", origin: "suggested", reasons: [{ code: "same_repo", value: "iht-desk", count: 2 }, { nope: 1 }] }],
      source_group_members: [
        { group_id: "g1", source_id: "s2" },
        { group_id: "g1", source_id: "s1" },
        { group_id: "g1", source_id: "gone" },
      ],
      import_sources: SOURCES,
      import_sessions: [
        { id: "i2b", source_id: "s2", build_id: null, status: "parsed", created_at: "2026-12-17T16:00:00Z" },
        { id: "i2a", source_id: "s2", build_id: "d1", status: "claimed", created_at: "2026-12-16T16:00:00Z" },
        { id: "i1", source_id: "s1", build_id: null, status: "expired", created_at: "2026-11-26T10:00:00Z" },
      ],
      composed_drafts: [{ build_id: "d2", client_id: "claude", composed_by: "Claude", composed_at: "2026-12-18T14:06:00Z", source_ids: ["s3"] }],
      blocked_grants: [{ client_id: "cursor", blocked_at: "2026-12-18T12:00:00+00:00" }],
    }, ["source_reads", "connector_permissions"]);
    const apps = async () => [
      { clientId: "cc", name: "Claude Code", uri: null, scopes: [], grantedAt: "2026-11-26T09:00:00Z" },
      { clientId: "claude", name: "Claude", uri: null, scopes: [], grantedAt: "2026-12-02T08:30:00Z" },
      { clientId: "cursor", name: "Cursor", uri: null, scopes: [], grantedAt: "2026-12-01T12:00:00.000Z" },
    ];
    const hub = await readHub(A, NOW, deps(client, apps));
    if (!hub.live) throw new Error("expected the hub");

    expect(calls.findIndex((c) => c.table === "rpc" && c.op === "suggest_source_groups")).toBeLessThan(calls.findIndex((c) => c.table === "import_sources"));
    const sourceColumns = calls.find((c) => c.table === "import_sources" && c.op === "select")!.args[0] as string;
    expect(sourceColumns).not.toMatch(/redacted_path|text|entries/);
    expect(calls).toContainEqual({ table: "import_sources", op: "is", args: ["deleted_at", null] });

    expect(hub.sources.map((s) => [s.id, s.project, s.importId, s.inBuild])).toEqual([
      ["s1", "iht-desk", null, false],
      ["s2", null, "i2b", true],
      ["s3", "portfolio", null, true],
    ]);
    expect(hub.sources[0].knownLosses).toEqual(["secrets_removed"]);
    // Members in time order; a member the page did not read is left out; a reason without a code is dropped.
    expect(hub.groups).toEqual([{ id: "g1", name: "iht-desk", origin: "suggested", reasons: [{ code: "same_repo", value: "iht-desk", count: 2 }], sourceIds: ["s1", "s2"] }]);

    // Newest sender first; a tool that has sent nothing comes after.
    expect(hub.tools.map((t) => [t.name, t.lastSentAt, t.blocked])).toEqual([
      ["Claude", "2026-12-18T14:06:00Z", false],
      ["Claude Code", "2026-12-17T16:00:00Z", false],
      ["Cursor", null, true],
    ]);
    expect(hub.tools[1].permissions).toEqual(DEFAULT_PERMISSIONS);
    expect(hub.readsLive).toBe(false);
    expect(hub.permissionsLive).toBe(false);
  });

  it("reads MC-08's log and MC-09's switches when they are there", async () => {
    const { client, calls } = fake({
      import_sources: SOURCES,
      source_reads: [{ client_id: "cc", tool: "Claude Code", kind: "get_source", source_ids: ["s1"], group_id: null, at: "2026-12-18T11:40:00Z" }],
      connector_permissions: [{ client_id: "cc", sources_write: true, drafts_write: false, sources_read: true, proposals_write: false }],
    });
    const apps = async () => [{ clientId: "cc", name: "Claude Code", uri: null, scopes: [], grantedAt: "2026-11-26T09:00:00Z" }];
    const hub = await readHub(A, NOW, deps(client, apps));
    if (!hub.live) throw new Error("expected the hub");
    expect(hub.readsLive).toBe(true);
    expect(hub.reads).toEqual([{ clientId: "cc", tool: "Claude Code", sourceIds: ["s1"], groupId: null, kind: "get_source", at: "2026-12-18T11:40:00Z" }]);
    expect(calls).toContainEqual({ table: "source_reads", op: "gte", args: ["at", "2026-12-11T15:00:00.000Z"] });
    expect(hub.permissionsLive).toBe(true);
    expect(hub.tools[0].permissions).toEqual({ sources_write: true, drafts_write: false, sources_read: true, proposals_write: false });
  });

  it("still shows the stored groups when the suggestion fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { client } = fake({ import_sources: SOURCES }, [], { data: null, error: { code: "42501", message: "no" } });
    const hub = await readHub(A, NOW, deps(client));
    expect(hub.live).toBe(true);
    expect(error).toHaveBeenCalledWith("[Drafts] suggest_source_groups failed", "42501");
    error.mockRestore();
  });
});

describe("the hub's writes (MC-07)", () => {
  it("dismisses a group by setting dismissed_at on it", async () => {
    const { client, calls } = fake({});
    await dismissGroup("g1", deps(client));
    expect(calls[0]).toEqual({ table: "source_groups", op: "update", args: [{ dismissed_at: expect.any(String) }] });
    expect(calls).toContainEqual({ table: "source_groups", op: "eq", args: ["id", "g1"] });
  });

  it("turns one switch in MC-09's table, keeping the others", async () => {
    const { client, calls } = fake({});
    await setPermission(A, "cc", DEFAULT_PERMISSIONS, "sources_read", true, deps(client));
    expect(calls[0]).toEqual({
      table: "connector_permissions",
      op: "upsert",
      args: [{ user_id: A, client_id: "cc", sources_write: true, drafts_write: true, sources_read: true, proposals_write: false, updated_at: expect.any(String) }, { onConflict: "user_id,client_id" }],
    });
  });

  it("Disconnect is the block and the revoke, and touches no source", async () => {
    const { client, calls } = fake({});
    const revoke = vi.fn(async () => undefined);
    await disconnectTool("claude", deps(client, undefined, revoke));
    expect(revoke).toHaveBeenCalledWith("claude");
    expect(calls).toEqual([]);
  });
});
