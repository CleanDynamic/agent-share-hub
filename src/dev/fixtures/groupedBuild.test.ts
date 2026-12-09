import { describe, expect, it } from "vitest";

import { madeByOf, usesOf } from "@/lib/build/graph";
import { refGroups, refLookup } from "@/lib/build/postRefs";
import { setupOfNode } from "@/lib/build/setup";
import type { NodeTree } from "@/lib/build/types";

import { GROUPED_COMMENTS, GROUPED_PART, GROUPED_PICKED, GROUPED_PICTURES, GROUPED_REFS, GROUPED_S, groupedBuild } from "./grouped";

const all = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...all(node.children ?? [])]);

/** Every `to` the post names. */
function refsIn(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) for (const each of value) refsIn(each, found);
  else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record.type === "ref" && record.attrs && typeof (record.attrs as { to?: unknown }).to === "string") found.push((record.attrs as { to: string }).to);
    for (const inner of Object.values(record)) refsIn(inner, found);
  }
  return found;
}

describe("groupedBuild (SW-00)", () => {
  it("builds its steps and groups without throwing", () => {
    const { steps, groups } = groupedBuild();
    expect(steps.map((step) => [step.number, step.id, step.kind])).toEqual([
      ["1", "g1", "prompt"],
      ["2", "g8", "prompt"],
      // SW-05: the agent Step 2 built (g10) is Built in this session and the dependency repository (g19) is setup: neither is numbered.
      ["3", "g11", "check"],
      ["4", "g14", "prompt"],
    ]);
    expect(groups.map((group) => group.key)).toEqual([...GROUPED_S]);
    expect(groups.map((group) => group.tool)).toEqual(["Claude", "Claude Code", "ChatGPT"]);
  });

  it("holds what was sent with each step in the shapes the code has today", () => {
    const { steps, making } = groupedBuild();
    const [plan, build, , hero] = steps;
    // Nested inside the prompt: the dataset and the repository, numbered inside Step 1 (SW-02).
    expect(plan.sentWith?.map((tile) => [tile.id, tile.kind, tile.number])).toEqual([
      ["g2", "dataset", "1.2"],
      ["g3", "repo", "1.3"],
    ]);
    // Attached to the prompt: the picture.
    expect(plan.attachments?.map((one) => one.name)).toEqual(["categories.png"]);
    expect(build.sentWith?.map((tile) => [tile.id, tile.kind])).toEqual([["g9", "code"]]);
    expect(hero.attachments?.map((one) => [one.name, one.note])).toEqual([
      ["oven.jpg", "Thing to edit"],
      ["logo.png", "Style reference"],
    ]);
    expect(making.workstreams?.map((part) => part.key)).toEqual([GROUPED_PART]);
  });

  it("resolves every reference", () => {
    const { tree, steps, groups, making, post } = groupedBuild();
    const nodes = all(tree);
    const ids = new Set(nodes.map((one) => one.id));
    for (const one of nodes) {
      for (const use of usesOf(one)) expect(ids.has(use.node_id), `${one.id} uses ${use.node_id}`).toBe(true);
      const maker = madeByOf(one);
      if (maker) expect(ids.has(maker), `${one.id} made by ${maker}`).toBe(true);
      const setup = setupOfNode(one);
      if (setup) expect(GROUPED_S as readonly string[], `${one.id} setup`).toContain(setup.session);
    }
    for (const id of GROUPED_PICTURES) expect(madeByOf(nodes.find((one) => one.id === id) as NodeTree)).toBe("g14");
    expect(GROUPED_PICTURES as readonly string[]).toContain(GROUPED_PICKED);

    const lookup = refLookup(refGroups({ steps, groups, making }));
    const named = refsIn(post);
    expect(named).toEqual([...GROUPED_REFS]);
    for (const to of named) expect(lookup.get(to), to).toBeDefined();
    // The comment quotes Step 2.
    for (const comment of GROUPED_COMMENTS) expect(steps.find((step) => step.id === comment.nodeId)?.number).toBe("2");
  });
});
