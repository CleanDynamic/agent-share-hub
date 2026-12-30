import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { composedOf, readComposedDraft, settleRebuilt, takeOverDraft, type ComposedClient } from "./composedDraft";

const BUILD = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const NODE = "a0000000-0000-4000-8000-0000000000aa";

const ROW = {
  build_id: BUILD,
  composed_by: "Claude",
  composed_at: "2026-12-18T14:06:00Z",
  revision: 2,
  source_ids: ["s1", "s2", "s3"],
  tools: ["Gemini", "Claude Code"],
  counts: { values: 48, by_source: { quoted: 31, read_from_file: 9, ai_written: 7, rebuilt: 1, invented: 5 } },
  gaps: [{ text: "How the chart reached the calculator", node_id: null }, { text: "" }, "not a gap"],
  rebuilt: [{ key: "chart-1", node_id: NODE, settled: null }, { key: "x", settled: "kept" }],
  ai_written: [NODE, 4],
  secrets: [{ kind: "openai_key", count: 2 }],
};

function fake(answer: { data: unknown; error: unknown }, rpcError: unknown = null) {
  const calls: unknown[][] = [];
  const client = {
    from: (table: string) => ({
      select: (columns: string) => ({
        eq: (c: string, v: string) => ({
          maybeSingle: () => {
            calls.push(["read", table, columns, c, v]);
            return Promise.resolve(answer);
          },
        }),
      }),
    }),
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push(["rpc", fn, args]);
      return Promise.resolve({ data: null, error: rpcError });
    },
  };
  return { client: client as unknown as ComposedClient, calls };
}

describe("MC-06 the composed record", () => {
  it("reads the row as the panel does, leaving out what is malformed", () => {
    const d = composedOf(ROW);
    expect(d.composedBy).toBe("Claude");
    expect(d.sources).toBe(3);
    expect(d.tools).toEqual(["Gemini", "Claude Code"]);
    expect(d.values).toEqual({ quoted: 31, read_from_file: 9, from_conversation: 0, ai_written: 7, rebuilt: 1, written_from_output: 0 });
    expect(d.gaps).toEqual([{ text: "How the chart reached the calculator", nodeId: null }]);
    expect(d.rebuilt).toEqual([{ nodeId: NODE, settled: null }]);
    expect(d.aiWritten).toEqual([NODE]);
    expect(d.secrets).toEqual([{ kind: "openai_key", count: 2 }]);
  });

  it("reads the description's tag only when the row says true", () => {
    expect(composedOf({ ...ROW, description_ai: true }).descriptionWritten).toBe(true);
    expect(composedOf({ ...ROW, description_ai: "true" }).descriptionWritten).toBe(false);
    expect(composedOf(ROW).descriptionWritten).toBe(false);
  });

  it("is not live until the migration is applied, and null for a draft a person made", async () => {
    expect(await readComposedDraft(BUILD, fake({ data: null, error: { code: "PGRST205" } }).client)).toEqual({ live: false });
    expect(await readComposedDraft(BUILD, fake({ data: null, error: null }).client)).toEqual({ live: true, draft: null });
    await expect(readComposedDraft(BUILD, fake({ data: null, error: { code: "42501" } }).client)).rejects.toThrow();
  });

  it("reads one draft's row by its build, with named columns", async () => {
    const f = fake({ data: ROW, error: null });
    const read = await readComposedDraft(BUILD, f.client);
    expect(read.live && read.draft?.buildId).toBe(BUILD);
    expect(f.calls[0][1]).toBe("composed_drafts");
    expect(f.calls[0][2]).not.toContain("*");
    expect(f.calls[0].slice(3)).toEqual(["build_id", BUILD]);
  });

  it("settles a rebuilt prompt through the function that refuses a connected tool", async () => {
    const f = fake({ data: null, error: null });
    await settleRebuilt(BUILD, NODE, "removed", f.client);
    expect(f.calls).toEqual([["rpc", "settle_composed_rebuilt", { _draft_id: BUILD, _node_id: NODE, _choice: "removed" }]]);
    await expect(settleRebuilt(BUILD, NODE, "kept", fake({ data: null, error: { code: "BGNOF" } }, { code: "BGNOF" }).client)).rejects.toThrow();
  });
});

describe("RE-06 a draft still being written", () => {
  it("says so while the tool is writing it, and not once it is done", () => {
    expect(composedOf({ ...ROW, writing_since: "2026-12-28T10:00:00Z" }).writing).toBe(true);
    expect(composedOf({ ...ROW, writing_since: null }).writing).toBe(false);
    expect(composedOf(ROW).writing).toBe(false);
  });

  it("reads the record as before until the column is there", async () => {
    const asked: string[] = [];
    const client = { from: () => ({ select: (columns: string) => ({ eq: () => ({ maybeSingle: () => {
      asked.push(columns);
      return Promise.resolve(columns.includes("writing_since") ? { data: null, error: { code: "42703" } } : { data: ROW, error: null });
    } }) }) }) } as unknown as ComposedClient;
    const read = await readComposedDraft(BUILD, client);
    expect(read.live && read.draft?.composedBy).toBe("Claude");
    expect(asked).toHaveLength(2);
  });

  it("is taken over with one call, and says when that failed", async () => {
    const { client, calls } = fake({ data: null, error: null });
    await takeOverDraft(BUILD, client);
    expect(calls).toEqual([["rpc", "set_draft_writing", { _draft_id: BUILD, _writing: false }]]);
    await expect(takeOverDraft(BUILD, fake({ data: null, error: null }, { code: "BGNOF" }).client)).rejects.toThrow();
  });
});
