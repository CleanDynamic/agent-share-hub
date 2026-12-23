import { beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({ tables: {} as Record<string, { data: unknown; error: unknown }>, rpc: vi.fn(), names: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const query = (table: string) => {
    const chain: Record<string, unknown> = {};
    for (const step of ["select", "eq", "is", "in", "not", "order", "limit"]) chain[step] = () => chain;
    chain.then = (done: (value: unknown) => unknown) => Promise.resolve(stubs.tables[table] ?? { data: [], error: null }).then(done);
    return chain;
  };
  return { supabase: { from: query, rpc: stubs.rpc } };
});
vi.mock("@/lib/notifications/stepNumbers", () => ({ resolveStepNames: stubs.names }));

import { listUsedSuggestions, readMostReusedStep, usedSuggestionsOf } from "./whereItWent";

const N = "11111111-1111-4111-8111-111111111111";
const BUILD = { id: "b1", slug: "bakery", title: "Bakery homepage", creator: { username: "maya-r" } };

beforeEach(() => {
  stubs.tables = {};
  stubs.rpc.mockReset();
  stubs.names.mockReset().mockResolvedValue(new Map([[`b1:${N}`, "4 · Build the homepage"]]));
});

describe("CN-10: the suggestions a builder used", () => {
  it("names the step as it is now, links to it, and lists the latest use first", () => {
    const rows = [
      { id: "a", build_id: "b1", node_id: N, used_at: "2026-10-01T10:00:00Z", title: "Old title" },
      { id: "b", build_id: "b1", node_id: "gone", used_at: "2026-10-02T10:00:00Z", title: "Rank them" },
      { id: "c", build_id: "hidden", node_id: N, used_at: "2026-10-03T10:00:00Z", title: "x" },
    ];
    const out = usedSuggestionsOf(rows, new Map([["b1", BUILD]]), new Map([[`b1:${N}`, "4 · Build the homepage"]]));
    expect(out.map((one) => [one.id, one.step, one.to])).toEqual([
      ["b", "Rank them", "/b2/bakery"],
      ["a", "Step 4 · Build the homepage", `/b2/bakery#node-${N}`],
    ]);
    expect(out[0]).toMatchObject({ build: "Bakery homepage", builder: "maya-r" });
  });

  it("reads comments and replies, and does without a column that is not there yet", async () => {
    stubs.tables = {
      build_comments: { data: [{ id: "a", build_id: "b1", node_id: N, used_at: "2026-10-01T10:00:00Z", title: null }], error: null },
      post_attachments: { data: null, error: { code: "42703" } },
      builds: { data: [BUILD], error: null },
    };
    expect((await listUsedSuggestions("u1")).map((one) => one.id)).toEqual(["a"]);
    stubs.tables.post_attachments = { data: null, error: { code: "57014" } };
    await expect(listUsedSuggestions("u1")).rejects.toBeTruthy();
  });
});

describe("CN-10: the most reused step", () => {
  it("answers its number, its builds and its address", async () => {
    stubs.rpc.mockResolvedValue({ data: [{ build_id: "b1", slug: "bakery", node_id: N, builds: 5 }], error: null });
    expect(await readMostReusedStep("maya")).toEqual({ step: "Step 4", builds: 5, to: `/b2/bakery#node-${N}` });
  });

  it("answers null with none, and before the migration", async () => {
    stubs.rpc.mockResolvedValue({ data: [], error: null });
    expect(await readMostReusedStep("maya")).toBeNull();
    stubs.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    expect(await readMostReusedStep("maya")).toBeNull();
  });
});
