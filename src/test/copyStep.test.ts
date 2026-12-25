// RP-02 Part 3: the copy of a step someone passes on. It is the browser's own copy to the letter, made where the browser can't change it; and
// the function that makes it never says anything about the step.

import { describe, expect, it, vi } from "vitest";

import { COPY_STEP_COPY, copyStep, type CopyDeps } from "../../supabase/functions/copy-step/core";
import { stepCopy, type CopyRow, type CopySource } from "../../supabase/functions/_shared/steps/copy";
import { RATE_RULES } from "../../supabase/functions/_shared/rateLimit";
import type { Build, NodeTree } from "@/lib/build/types";
import { partSnapshot } from "@/lib/library/savedItems";

const STEP = "33333333-0000-4000-8000-000000000001";
const row = (id: string, parent_id: string | null, position: number, payload: unknown, extra: Partial<CopyRow> = {}): CopyRow => ({ id, parent_id, position, type: "prompt", title: `Tile ${id}`, note: null, payload, contributor_id: null, ...extra });
/** A part with tiles inside tiles, and every kind of evidence methodOf takes off or labels. */
const NODES: CopyRow[] = [
  row(STEP, null, 4, { prompt: "Name every figure with its tax year.", run_cost: { amount: 2 }, trace_url: "https://example.com/t", source_was: { prompt: "old" } }, { contributor_id: "helper-1", note: "Do this first" }),
  row("b", STEP, 2, { questions: ["Which band?"], answer: { band: "basic" } }, { type: "decision" }),
  row("a", STEP, 1, { version: 3, previous: [{ version: 2 }], helpers: [{ name: "Checker", did: "Found two" }] }, { type: "agent", title: null }),
  row("a1", "a", 1, { rows: [{ value: { n: 1 } }], measured: { ms: 40 } }, { type: "eval_run" }),
  row("a2", "a", 2, null),
];
const BUILD = { id: "22222222-0000-4000-8000-000000000001", title: "Tax calculator", slug: "tax-calculator", creator_id: "maya" };
const SOURCE: CopySource = { stamp: "s1", build: BUILD, nodes: NODES };

const tree = (parent: string | null): NodeTree[] => NODES.filter((node) => node.parent_id === parent).sort((a, b) => a.position - b.position).map((node) => ({ ...node, children: tree(node.id) }) as unknown as NodeTree);

const deps = (over: Partial<CopyDeps> = {}): CopyDeps => ({ withinLimit: async () => true, read: async () => SOURCE, keep: vi.fn(async () => undefined), ...over });

describe("the copy", () => {
  it("is the browser's own, tile for tile", () => {
    expect(stepCopy(SOURCE, STEP)).toEqual(partSnapshot(tree(null)[0], BUILD as unknown as Build));
  });

  it("keeps the method and leaves the evidence with the build that earned it", () => {
    const text = JSON.stringify(stepCopy(SOURCE, STEP));
    expect(text).toContain("Name every figure with its tax year.");
    for (const evidence of ["run_cost", "trace_url", "source_was", "Found two", "measured", "previous"]) expect(text, evidence).not.toContain(evidence);
  });

  it("is nothing for a step the rows don't hold", () => expect(stepCopy(SOURCE, "elsewhere")).toBeNull());
});

describe("copy-step", () => {
  it("keeps the copy with the stamp it was read with, and answers ok and nothing else", async () => {
    const d = deps();
    expect(await copyStep({ step: STEP.toUpperCase() }, d)).toEqual({ status: 200, body: { ok: true } });
    expect(d.keep).toHaveBeenCalledWith(STEP, "s1", stepCopy(SOURCE, STEP));
  });

  it("ignores anything else it is sent", async () => {
    const d = deps();
    await copyStep({ step: STEP, snapshot: { payload: { prompt: "changed by the browser" } }, stamp: "mine" }, d);
    expect(JSON.stringify((d.keep as ReturnType<typeof vi.fn>).mock.calls)).not.toContain("changed by the browser");
  });

  it("says the same for a draft's step and for none", async () => {
    const d = deps({ read: async () => null });
    expect(await copyStep({ step: STEP }, d)).toEqual({ status: 404, body: { error: COPY_STEP_COPY.gone } });
    expect(d.keep).not.toHaveBeenCalled();
  });

  it("refuses what isn't a step, too many, and too long, and keeps none of them", async () => {
    const long = { ...SOURCE, nodes: [row(STEP, null, 1, { prompt: "x".repeat(300_000) })] };
    const cases: [unknown, Partial<CopyDeps>, number][] = [[{}, {}, 400], [{ step: "1; drop" }, {}, 400], [{ step: STEP }, { withinLimit: async () => false }, 429], [{ step: STEP }, { read: async () => long }, 413]];
    for (const [body, over, status] of cases) {
      const d = deps(over);
      expect((await copyStep(body, d)).status).toBe(status);
      expect(d.keep).not.toHaveBeenCalled();
    }
  });

  it("has an hourly limit of its own", () => expect(RATE_RULES["copy-step"]).toEqual({ limit: 120, windowSeconds: 3600 }));
});
