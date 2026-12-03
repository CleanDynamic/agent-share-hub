// CS-09b: the first change as data, the sentence made from it, and the columns that may not be there.

import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ updateResult: { error: null as null | { code: string } }, selectResult: { data: [] as unknown[], error: null as null | { code: string } }, updates: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (patch: unknown) => {
        db.updates.push(patch);
        return { eq: async () => db.updateResult };
      },
      select: () => ({ in: async () => db.selectResult }),
    }),
  },
}));

import type { ChangeSet } from "./rebuild";
import { firstChangeLine, firstChangeOf, readFirstChange, readRebuildStored, resetRebuildStoredColumns, stepNumberOf, storedOf, writeRebuildStored } from "./rebuildStored";
import type { NodeTree } from "./types";

const node = (id: string, children: NodeTree[] = []) => ({ id, children }) as unknown as NodeTree;
const empty: ChangeSet = { added: [], removed: [], changed: [], outcome_changed: false, title_changed: false, cover_changed: false, events_added: 0, header: [] };
const ref = (node_id: string, title: string | null, type_label = "Prompt") => ({ node_id, type: "prompt", type_label, title });

beforeEach(() => {
  resetRebuildStoredColumns();
  db.updateResult = { error: null };
  db.selectResult = { data: [], error: null };
  db.updates = [];
});

describe("firstChangeOf", () => {
  it("is the first of changed, then added, then removed, as data", () => {
    const changed = { node_id: "d4", source_node_id: "s4", type: "prompt", type_label: "Prompt", title: "Build the homepage", fields: [{ key: "text", label: "Prompt text", before: "a", after: "b" }] };
    expect(firstChangeOf({ ...empty, changed: [changed], added: [ref("d9", "New")] })).toEqual({ kind: "changed", node_id: "d4", source_node_id: "s4", title: "Build the homepage", field: "text", type_label: "Prompt" });
    expect(firstChangeOf({ ...empty, added: [ref("d9", "New")], removed: [ref("s2", "Old")] })?.kind).toBe("added");
    expect(firstChangeOf({ ...empty, removed: [ref("s2", "Old")] })).toMatchObject({ kind: "removed", node_id: "s2", title: "Old" });
    expect(firstChangeOf(empty)).toBeNull();
  });

  it("keeps the two models of a swap", () => {
    const changed = { node_id: "d1", source_node_id: "s1", type: "prompt", type_label: "Prompt", title: null, fields: [{ key: "model", label: "Model", before: "Sonnet", after: "Llama" }] };
    expect(firstChangeOf({ ...empty, changed: [changed] })).toMatchObject({ field: "model", before: "Sonnet", after: "Llama" });
  });

  it("calls a title-only rebuild light, and one with a changed step not", () => {
    expect(storedOf({ ...empty, title_changed: true })).toEqual({ rebuild_first_change: null, rebuild_light: true });
    expect(storedOf({ ...empty, removed: [ref("s2", "Old")] }).rebuild_light).toBe(false);
  });
});

describe("firstChangeLine", () => {
  const tree = [node("a"), node("b", [node("d4")])];
  const base = { source_node_id: null, field: null, type_label: "Prompt" };

  it("says each kind in serialiseChangeSet's words, with the step's number in the build as it is now", () => {
    expect(stepNumberOf(tree, "d4")).toBe(3);
    expect(firstChangeLine({ ...base, kind: "changed", node_id: "d4", title: "Build the homepage", field: "text" }, tree)).toBe("Δ Changed the prompt of Step 3 'Build the homepage'");
    expect(firstChangeLine({ ...base, kind: "added", node_id: "d4", title: "Summarise" }, tree)).toBe("Δ Added a prompt as Step 3 'Summarise'");
    expect(firstChangeLine({ ...base, kind: "moved", node_id: "a", title: "Intro" }, tree)).toBe("Δ Moved the prompt 'Intro' to Step 1");
    expect(firstChangeLine({ ...base, kind: "changed", node_id: "d4", title: null, field: "model", before: "Sonnet", after: "Llama" }, tree)).toBe("Δ Swapped model: Sonnet → Llama in Step 3");
  });

  it("follows a renumbering: the same stored change reads a new number", () => {
    const first = { ...base, kind: "changed" as const, node_id: "d4", title: "Build the homepage", field: "text" };
    expect(firstChangeLine(first, [node("new"), ...tree])).toBe("Δ Changed the prompt of Step 4 'Build the homepage'");
  });

  it("reads a step that is gone by its stored title, with no number", () => {
    expect(firstChangeLine({ ...base, kind: "changed", node_id: "gone", title: "Build the homepage", field: "text" }, tree)).toBe("Δ Changed the prompt 'Build the homepage'");
    expect(firstChangeLine({ ...base, kind: "removed", node_id: "s2", title: "Old" }, tree)).toBe("Δ Removed the prompt 'Old'");
  });

  it("is null before there is a first change", () => {
    expect(firstChangeLine(null, tree)).toBeNull();
  });
});

describe("readFirstChange", () => {
  it("reads a stored value, and is null for anything else", () => {
    expect(readFirstChange({ kind: "added", node_id: "d1", title: "T", type_label: "Prompt" })).toMatchObject({ kind: "added", title: "T" });
    expect(readFirstChange(null)).toBeNull();
    expect(readFirstChange("Δ changed")).toBeNull();
    expect(readFirstChange({ kind: "other", node_id: "x" })).toBeNull();
    expect(readFirstChange({ kind: "added" })).toBeNull();
  });
});

describe("before the migration is applied", () => {
  it("writes nothing and says so when the columns are not there, and does not ask again", async () => {
    db.updateResult = { error: { code: "42703" } };
    expect(await writeRebuildStored("b1", { rebuild_first_change: null, rebuild_light: false })).toBe(false);
    expect(await writeRebuildStored("b1", { rebuild_first_change: null, rebuild_light: false })).toBe(false);
    expect(db.updates).toHaveLength(1);
  });

  it("reads nothing when the columns are not there, and the stored pair when they are", async () => {
    db.selectResult = { data: [], error: { code: "42703" } };
    expect((await readRebuildStored(["b1"])).size).toBe(0);
    resetRebuildStoredColumns();
    db.selectResult = { data: [{ id: "b1", rebuild_first_change: { kind: "added", node_id: "d1", title: "T", type_label: "Prompt" }, rebuild_light: true }], error: null };
    expect((await readRebuildStored(["b1"])).get("b1")).toMatchObject({ light: true, first: { kind: "added" } });
  });
});
