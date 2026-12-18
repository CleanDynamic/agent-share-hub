import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { deleteSource, listSources, sourceCopyPath, SOURCES_NOT_LIVE, type SourcesClient } from "./sources";

const A = "a0000000-0000-4000-8000-0000000005aa";

/** A client that answers the reads and writes these functions make, and records them. */
function fake(answers: { list?: { data: unknown; error: unknown; count?: number }; update?: Array<{ data: unknown; error: unknown }>; remove?: { error: unknown } } = {}) {
  const calls: Array<{ op: string; args: unknown[] }> = [];
  const updates = [...(answers.update ?? [])];
  const client = {
    from: (table: string) => ({
      select: (columns: string, options?: unknown) => {
        calls.push({ op: "select", args: [table, columns, options] });
        const chain = {
          eq: (c: string, v: string) => (calls.push({ op: "eq", args: [c, v] }), chain),
          is: (c: string, v: null) => (calls.push({ op: "is", args: [c, v] }), chain),
          order: (c: string, o: unknown) => (calls.push({ op: "order", args: [c, o] }), chain),
          limit: (n: number) => (calls.push({ op: "limit", args: [n] }), Promise.resolve(answers.list ?? { data: [], error: null, count: 0 })),
        };
        return chain;
      },
      update: (patch: Record<string, unknown>) => {
        calls.push({ op: "update", args: [table, patch] });
        return {
          eq: (c: string, v: string) => ({
            select: () => (calls.push({ op: "update-eq", args: [c, v] }), Promise.resolve(updates.shift() ?? { data: [{ id: v }], error: null })),
          }),
        };
      },
    }),
    storage: {
      from: (bucket: string) => ({
        remove: (paths: string[]) => (calls.push({ op: "remove", args: [bucket, paths] }), Promise.resolve(answers.remove ?? { error: null })),
      }),
    },
  } as unknown as SourcesClient;
  return { client, calls };
}

describe("listSources (MC-05)", () => {
  it("reads the builder's kept sources, newest first, with a count", async () => {
    const { client, calls } = fake({
      list: {
        data: [{ id: "s1", tool: "Claude Code", title: "Build the IHT calculator engine", source_kind: "session_log", revision: 2, created_at: "2026-12-18T10:00:00Z", updated_at: "2026-12-18T11:00:00Z", deleted_at: null }],
        error: null,
        count: 14,
      },
    });
    const read = await listSources(A, 4, client);
    expect(read).toEqual({
      live: true,
      count: 14,
      latest: [{ id: "s1", tool: "Claude Code", title: "Build the IHT calculator engine", sourceKind: "session_log", revision: 2, createdAt: "2026-12-18T10:00:00Z", updatedAt: "2026-12-18T11:00:00Z", deletedAt: null }],
    });
    expect(calls).toContainEqual({ op: "eq", args: ["user_id", A] });
    expect(calls).toContainEqual({ op: "is", args: ["deleted_at", null] });
    expect(calls).toContainEqual({ op: "limit", args: [4] });
    // Metadata only: the copy's text is never asked for.
    expect(String(calls[0].args[1])).not.toMatch(/redacted_path|entries|project_hints/);
  });

  it("is not live until the migration is applied, and never throws for the missing table", async () => {
    for (const code of ["PGRST205", "42P01"]) {
      const { client } = fake({ list: { data: null, error: { code, message: "missing" } } });
      await expect(listSources(A, 4, client)).resolves.toEqual(SOURCES_NOT_LIVE);
    }
  });

  it("any other failure is a failure", async () => {
    const { client } = fake({ list: { data: null, error: { code: "57014", message: "timeout" } } });
    await expect(listSources(A, 4, client)).rejects.toMatchObject({ code: "57014" });
  });

  it("reads nothing without a builder", async () => {
    const { client, calls } = fake();
    await expect(listSources(null, 4, client)).resolves.toEqual(SOURCES_NOT_LIVE);
    expect(calls).toHaveLength(0);
  });
});

describe("deleteSource (MC-05)", () => {
  it("marks the source, removes every revision's copy, then clears the path", async () => {
    const { client, calls } = fake();
    const done = await deleteSource(A, "s1", client, async () => ["i1", "i2"]);
    expect(done).toBe(true);
    expect(calls.map((c) => c.op)).toEqual(["update", "update-eq", "remove", "update", "update-eq"]);
    expect(calls[0].args[1]).toHaveProperty("deleted_at");
    expect(calls[2].args).toEqual(["imports", [sourceCopyPath(A, "i1"), sourceCopyPath(A, "i2")]]);
    expect(calls[2].args[1]).toEqual([`${A}/sources/i1.txt`, `${A}/sources/i2.txt`]);
    expect(calls[3].args[1]).toEqual({ redacted_path: null });
  });

  it("a source that is not the builder's is not touched further", async () => {
    const { client, calls } = fake({ update: [{ data: [], error: null }] });
    const imports = vi.fn(async () => ["i1"]);
    expect(await deleteSource(A, "s9", client, imports)).toBe(false);
    expect(imports).not.toHaveBeenCalled();
    expect(calls.some((c) => c.op === "remove")).toBe(false);
  });

  it("a refused mark (a connected tool, or the database's guard) removes nothing", async () => {
    const { client, calls } = fake({ update: [{ data: null, error: { code: "42501" } }] });
    await expect(deleteSource(A, "s1", client, async () => ["i1"])).rejects.toMatchObject({ code: "42501" });
    expect(calls.some((c) => c.op === "remove")).toBe(false);
  });

  it("copies that cannot be removed keep the path, so deleting again removes them", async () => {
    const { client, calls } = fake({ remove: { error: { name: "StorageApiError" } } });
    await expect(deleteSource(A, "s1", client, async () => ["i1"])).rejects.toMatchObject({ name: "StorageApiError" });
    expect(calls.filter((c) => c.op === "update")).toHaveLength(1);
  });
});
