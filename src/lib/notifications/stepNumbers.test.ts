// CS-11: a notification names a step by its node id; the number is worked out from the build as it is now.

import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { BuildNode } from "@/lib/build/types";
import { stepPhrase } from "@/lib/build/placement";
import { stepNameOf, stepNumberOf, stepRefOf } from "./stepNumbers";

const prompt = (id: string, position: number): BuildNode =>
  ({ id, build_id: "b1", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Prompt ${id}` }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00.000Z" }) as unknown as BuildNode;

describe("stepNumberOf", () => {
  it("still names the right number after the steps before it are renumbered", () => {
    const before = [prompt("a", 1), prompt("b", 2), prompt("c", 3), prompt("d", 4)];
    expect(stepNumberOf(before, "d")).toBe("4");
    // Two steps before it go (or fold into a group): the same node is now Step 2.
    const after = [prompt("c", 1), prompt("d", 2)];
    expect(stepNumberOf(after, "d")).toBe("2");
  });

  it("names a tile sent with a step by its number inside it, Step 1.1 (TR-02)", () => {
    const code = { ...prompt("c", 1), type: "code", parent_id: "a", payload: { source: "x" } } as unknown as BuildNode;
    const rows = [prompt("a", 1), code, prompt("b", 2)];
    expect(stepNumberOf(rows, "c")).toBe("1.1");
    expect(stepNumberOf(rows, "a")).toBe("1");
    expect(stepNumberOf(rows, "b")).toBe("2");
  });

  it("is null for a step that is gone or still in the tray", () => {
    expect(stepNumberOf([prompt("a", 1)], "zzz")).toBeNull();
    expect(stepNumberOf([{ ...prompt("a", 1), position: null as unknown as number }], "a")).toBeNull();
  });
});

describe("stepRefOf", () => {
  it("reads a suggestion's step in the row's build, and a used step in its source build", () => {
    expect(stepRefOf({ notification_type: "suggestion", metadata: { build_id: "b1", node_id: "n1" } })).toEqual({ buildId: "b1", nodeId: "n1" });
    expect(stepRefOf({ notification_type: "suggestion_used", metadata: { build_id: "b1", node_id: "n1" } })).toEqual({ buildId: "b1", nodeId: "n1" });
    expect(stepRefOf({ notification_type: "piece_used", metadata: { build_id: "new", source_build_id: "src", node_id: "n9" } })).toEqual({ buildId: "src", nodeId: "n9" });
  });

  it("is null for a kind that names no step, and for a row with no node", () => {
    expect(stepRefOf({ notification_type: "comment", metadata: { build_id: "b1", node_id: "n1" } })).toBeNull();
    expect(stepRefOf({ notification_type: "suggestion", metadata: { build_id: "b1" } })).toBeNull();
    expect(stepRefOf({ notification_type: "suggestion", metadata: null })).toBeNull();
  });
});

describe("stepNameOf (LC-08, R3)", () => {
  const titled = (id: string, position: number, title: string): BuildNode => ({ ...prompt(id, position), title }) as BuildNode;

  it("names a step as the List does, number and title: \"suggested an edit to Step 2 · Build the homepage\"", () => {
    const rows = [titled("a", 1, "Brand brief"), titled("b", 2, "Build the homepage")];
    expect(stepNameOf(rows, "b")).toBe("2 · Build the homepage");
    expect(stepPhrase(stepNameOf(rows, "b") ?? "")).toBe("Step 2 · Build the homepage");
  });

  it("names an untitled prompt by its first words in quotes (Decision 4), as a menu or a tag does", () => {
    const rows = [prompt("a", 1), prompt("b", 2)];
    expect(stepPhrase(stepNameOf(rows, "b") ?? "")).toBe('Step 2 · "Prompt b"');
  });

  it("names a piece inside a step by where it is: its number, its kind and its step (TR-03)", () => {
    const code = { ...prompt("c", 1), type: "code", parent_id: "a", title: "router.ts", payload: { source: "x" } } as unknown as BuildNode;
    expect(stepPhrase(stepNameOf([titled("a", 1, "Plan"), code], "c") ?? "")).toBe("1.1 · Code · Step 1");
  });
});
