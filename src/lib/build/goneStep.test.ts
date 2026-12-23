import { describe, expect, it, vi } from "vitest";

const answers: Record<string, { data: unknown; error: unknown }> = {};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "in", "not", "limit"]) chain[name] = () => chain;
      chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve(answers[table]).then(resolve);
      return chain;
    },
  },
}));

import { copiesOf, nearestOf, readGoneStep, type StepCopy } from "./goneStep";

const node = { id: "n9", build_id: "other", parent_id: null, position: 1, type: "prompt", title: "Copy", note: null, payload: { text: "hello" }, source_ref: { node_id: "gone" }, event_id: null, is_gap: false, created_at: "" };

describe("goneStep (CN-12)", () => {
  it("follows removals to a step still here, and stops at a loop", () => {
    const here = new Set(["c"]);
    expect(nearestOf("a", [{ node_id: "a", nearest_id: "b" }, { node_id: "b", nearest_id: "c" }], here)).toBe("c");
    expect(nearestOf("a", [{ node_id: "a", nearest_id: "b" }, { node_id: "b", nearest_id: "a" }], here)).toBeNull();
    expect(nearestOf("a", [], here)).toBeNull();
  });

  it("keeps one copy a build, the page's own first", () => {
    const copy = (slug: string, nodeId: string) => ({ slug, nodeId, title: slug, snapshot: {} }) as unknown as StepCopy;
    expect(copiesOf([copy("x", "1")], [copy("x", "2"), copy("y", "3")]).map((c) => c.nodeId)).toEqual(["1", "3"]);
  });

  it("offers the copies when the nearest can't be read yet, and drops a build that isn't posted", async () => {
    answers.build_nodes = { data: [node, { ...node, id: "n8", build_id: "hidden" }], error: null };
    answers.removed_steps = { data: null, error: { code: "PGRST205" } };
    answers.builds = { data: [{ id: "other", slug: "other-build", title: "Other" }], error: null };
    const read = await readGoneStep("mine", "gone", new Set());
    expect(read.nearest).toBeNull();
    expect(read.copies.map((c) => [c.slug, c.nodeId])).toEqual([["other-build", "n9"]]);
  });
});
