// TR-04: an input points at a piece by its id. Its name, number and later version are read from where the piece stands now.
import { describe, expect, it } from "vitest";

import { buildSteps, usesOf } from "./graph";
import { branchNamesOf } from "./sessionBranches";
import { EDGES_COPY, pieceOf, stepEdgesOf, usersOf, type EdgeContext } from "./stepEdges";
import { groupOutputs, stepGroupsOf } from "./stepGroups";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, type, title: null, note: null, payload, position, source_ref: null, event_id: null, children }) as unknown as NodeTree;

const takes = (id: string, kind = "file") => ({ kind, node_id: id });

/** Step 1 writes a schema and runs a command; step 2 changes the schema; step 3 uses the first version, the command and a branch. */
const tree: NodeTree[] = [
  node("p1", "prompt", { text: "Write the schema" }, 1, null, [node("k1", "command", { command: "npx vitest run" }, 1, "p1")]),
  node("c1", "code", { filename: "src/schema.ts", language: "typescript", source: "a", made_by: "p1" }, 2),
  node("p2", "prompt", { text: "Change it", uses: [takes("c1")] }, 3),
  node("c2", "code", { filename: "src/schema.ts", language: "typescript", source: "b", made_by: "p2", based_on: "c1" }, 4),
  node("p3", "prompt", { text: "Use it", uses: [takes("c1"), takes("k1", "output"), takes("s2", "branch"), takes("gone")] }, 5),
];

const contextOf = (of: NodeTree[]): EdgeContext => {
  const steps = buildSteps(of);
  return { steps, names: branchNamesOf([{ key: "s2", number: 2, extras: { ownCopy: "fix-totals" } } as never]), outputs: groupOutputs(stepGroupsOf(steps, of)) };
};

describe("inputs by piece (TR-04 Part 1)", () => {
  const ctx = contextOf(tree);
  const { inputs } = stepEdgesOf(ctx.steps[2], ctx);

  it("names each piece with its own number, never a new one", () => {
    expect(inputs.map((row) => [row.name, row.number, row.kind])).toEqual([
      ["src/schema.ts", "1.1", "Code"],
      ["npx vitest run", "1.2", "Command"],
      ["fix-totals", null, "Branch"],
    ]);
  });

  it("points at the version the step used, and says the newest one when the piece changed later", () => {
    expect(inputs[0].id).toBe("c1");
    expect(inputs[0].later).toEqual({ id: "c2", number: "2.1" });
    expect(EDGES_COPY.laterVersion("2.1")).toBe("A later version is 2.1");
    expect(inputs[1].later).toBeUndefined();
  });

  it("keeps the stored link as it was", () => {
    expect(usesOf(tree[4])).toEqual([takes("c1"), takes("k1", "output"), takes("s2", "branch"), takes("gone")]);
  });

  it("a branch whose session has none is not drawn", () => {
    expect(stepEdgesOf(ctx.steps[2], { ...ctx, names: {} }).inputs.map((row) => row.name)).toEqual(["src/schema.ts", "npx vitest run"]);
  });
});

describe("Used in (TR-04 Part 2)", () => {
  it("is worked out from the inputs", () => {
    const ctx = contextOf(tree);
    expect(usersOf(ctx, "c1")).toEqual(["2", "3"]);
    expect(usersOf(ctx, "k1")).toEqual(["3"]);
    expect(usersOf(ctx, "c2")).toEqual([]);
    expect(EDGES_COPY.usedInNumbers(["5", "7"])).toBe("Used in 5 and 7");
    expect(EDGES_COPY.usedInNumbers(["5", "7", "8", "9", "12"])).toBe("Used in 5, 7–9 and 12");
  });
});

describe("a step added before the others (TR-04 Part 5)", () => {
  it("renumbers every reference and moves none", () => {
    const before = contextOf(tree);
    const after = contextOf([node("p0", "prompt", { text: "Read the fixtures" }, 0), ...tree]);
    const of = (ctx: EdgeContext, id: string) => stepEdgesOf(ctx.steps.find((step) => step.id === id) as never, ctx).inputs;
    expect(of(after, "p3").map((row) => [row.id, row.number])).toEqual([["c1", "2.1"], ["k1", "2.2"], ["s2", null]]);
    expect(of(after, "p3").map((row) => row.id)).toEqual(of(before, "p3").map((row) => row.id));
    expect(of(after, "p3")[0].later).toEqual({ id: "c2", number: "3.1" });
    expect(usersOf(after, "c1")).toEqual(["3", "4"]);
    expect(pieceOf(after, "k1")?.stepId).toBe("p1");
  });
});
