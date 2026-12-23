// CN-09 H23: which copied steps of a draft changed where they came from.

import { describe, expect, it } from "vitest";

import { copiesIn, copyChangesOf } from "./copyChanges";

const node = (id: string, ref: Record<string, unknown> | null, children: unknown[] = []) => ({ id, created_at: "2026-10-10T00:00:00Z", source_ref: ref, children: children as never });

describe("a draft's copied steps", () => {
  it("are the ones that name a step of another build, however deep; not the rebuild's own source", () => {
    const tree = [node("a", { node_id: "s1", build_id: "b1" }, [node("deep", { node_id: "s2", build_id: "b2" })]), node("fork", { node_id: "s3", build_id: "parent" }), node("own", { node_id: "s4", build_id: "draft" }), node("plain", null), node("import", { build_id: "b1" })];
    expect(copiesIn(tree, "draft", "parent").map((copy) => copy.id)).toEqual(["a", "deep"]);
  });

  it("changed when their source was edited after the copy was made", () => {
    const copies = copiesIn([node("a", { node_id: "s1", build_id: "b1" }), node("b", { node_id: "s2", build_id: "b1" }), node("c", { node_id: "gone", build_id: "b1" })], "draft", null);
    const changes = copyChangesOf(copies, [{ id: "s1", title: "Build the homepage", updated_at: "2026-10-11T00:00:00Z" }, { id: "s2", title: "Deploy", updated_at: "2026-10-09T00:00:00Z" }], new Map([["b1", "bakery"]]));
    expect([...changes]).toEqual([["a", { name: "Build the homepage", to: "/b2/bakery#node-s1" }]]);
  });

  it("have no link when the source build is no longer posted", () => {
    const copies = copiesIn([node("a", { node_id: "s1", build_id: "b1" })], "draft", null);
    expect(copyChangesOf(copies, [{ id: "s1", title: null, updated_at: "2026-10-11T00:00:00Z" }], new Map()).get("a")).toEqual({ name: "the step", to: null });
  });
});
