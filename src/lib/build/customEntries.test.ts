// RT-03 Part 6: the maker's own custom entries: none before the migration or signed out, never an error; saved by name for reuse.

import { beforeEach, describe, expect, it, vi } from "vitest";

const me = vi.fn<() => Promise<string | null>>();
const result = { data: null as unknown, error: null as unknown };
const calls: { op: string; args: unknown[] }[] = [];
const chain: Record<string, (...args: unknown[]) => unknown> = {};
for (const op of ["select", "eq", "order", "limit", "upsert"]) {
  chain[op] = (...args: unknown[]) => {
    calls.push({ op, args });
    return op === "limit" || op === "upsert" ? Promise.resolve(result) : chain;
  };
}
vi.mock("@/lib/social/types", () => ({ currentUserId: () => me(), db: { from: () => chain } }));

import { customEntriesLive, forgetCustomEntries, readCustomEntries, saveCustomEntry } from "./customEntries";

beforeEach(() => {
  forgetCustomEntries();
  calls.length = 0;
  me.mockResolvedValue("user-1");
  result.data = null;
  result.error = null;
});

describe("custom entries on the maker's account", () => {
  it("reads none, and stops asking, while the table is missing", async () => {
    result.error = { code: "PGRST205", message: "missing" };
    expect(await readCustomEntries()).toEqual([]);
    expect(customEntriesLive()).toBe(false);
    calls.length = 0;
    expect(await readCustomEntries()).toEqual([]);
    await saveCustomEntry({ custom: true, kind: "server", name: "Blender MCP" });
    expect(calls).toEqual([]);
  });

  it("reads none signed out, without asking", async () => {
    me.mockResolvedValue(null);
    expect(await readCustomEntries()).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("reads rows back as entries, their kind and name from their columns", async () => {
    result.data = [{ kind: "server", name: "Blender MCP", fields: { link: "github.com/ahujasid/blender-mcp", runs_at: "local", api_key: "never" } }];
    expect(await readCustomEntries()).toEqual([{ custom: true, kind: "server", name: "Blender MCP", link: "github.com/ahujasid/blender-mcp", runs_at: "local" }]);
  });

  it("saves the entry's own fields under its compared name", async () => {
    await saveCustomEntry({ custom: true, kind: "model", name: "Desk Chart-Style", model_kind: "lora", built_on: "flux-2" });
    const upsert = calls.find((call) => call.op === "upsert");
    expect(upsert?.args[0]).toMatchObject({ user_id: "user-1", kind: "model", name: "Desk Chart-Style", normalised_name: "deskchartstyle", fields: { model_kind: "lora", built_on: "flux-2" } });
    expect(upsert?.args[1]).toEqual({ onConflict: "user_id,kind,normalised_name" });
  });
});
