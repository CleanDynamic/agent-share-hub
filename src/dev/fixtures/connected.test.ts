import { describe, expect, it } from "vitest";

import { refGroups, refLookup } from "@/lib/build/postRefs";

import { CONNECTED_A, CONNECTED_B, CONNECTED_COLOURS, CONNECTED_REFS, CONNECTED_S, connectedBuild } from "./connected";

/** Every `to` the post names: the ref marks on its words and the step a picture grid is linked to. */
function refsIn(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const each of value) refsIn(each, found);
  } else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record.type === "ref" && record.attrs && typeof (record.attrs as { to?: unknown }).to === "string") found.push((record.attrs as { to: string }).to);
    if (record.type === "postMediaGrid" && record.attrs && typeof (record.attrs as { step?: unknown }).step === "string") found.push((record.attrs as { step: string }).step);
    for (const inner of Object.values(record)) refsIn(inner, found);
  }
  return found;
}

describe("connectedBuild (CS-00)", () => {
  it("builds its steps and groups without throwing", () => {
    const { steps, groups, tree } = connectedBuild();
    expect(tree).toHaveLength(10);
    expect(steps.map((step) => step.id)).toEqual(["b1", "b2", "b3", "b4", "b7", "b5", "b8", "b9", "b6"]);
    // The Result is not a step: the List draws it from the tree's `result` node.
    expect(tree.some((one) => one.type === "result")).toBe(true);
    expect(groups).toHaveLength(4);
    expect(groups.map((group) => group.key)).toEqual([...CONNECTED_S]);
    expect(groups[3].colour).toBe(CONNECTED_COLOURS.s4);
  });

  it("keeps the details the series shows", () => {
    const { steps, making } = connectedBuild();
    const kinds = new Set(steps.map((step) => step.kind));
    for (const kind of ["prompt", "code", "check", "tool"]) expect(kinds, kind).toContain(kind);
    expect(steps.find((step) => step.id === "b7")?.colour).toBe(CONNECTED_COLOURS.code);
    expect(making.workstreams?.map((part) => part.key)).toEqual([CONNECTED_A, CONNECTED_B]);
    expect(making.workstreams?.[0].collapsed).toBe(true);
  });

  it("resolves every reference in the post", () => {
    const { steps, groups, making, post } = connectedBuild();
    const lookup = refLookup(refGroups({ steps, groups, making }));
    const named = refsIn(post);
    expect(named).toEqual(expect.arrayContaining([...CONNECTED_REFS]));
    for (const to of named) expect(lookup.get(to), to).toBeDefined();
  });
});
