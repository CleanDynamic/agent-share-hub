import { describe, expect, it, vi } from "vitest";
import type { NodeTree, NodeType } from "@/lib/build";
import { focusRequirement } from "./requirementTarget";

const types = [
  { key: "prompt", category: "instruction", is_active: true, sort: 1 },
  { key: "dataset", category: "artefact", is_active: true, sort: 2 },
] as unknown as NodeType[];
const node = (id: string, type: string, is_gap = false) => ({ id, type, is_gap, children: [] }) as unknown as NodeTree;

describe("focusRequirement", () => {
  it("selects the step that already satisfies the row", () => {
    const select = vi.fn();
    const add = vi.fn();
    expect(focusRequirement("instruction_or_artefact", [node("a", "prompt")], types, select, add)).toBe("selected");
    expect(select).toHaveBeenCalledWith("a");
    expect(add).not.toHaveBeenCalled();
  });
  it("adds the first step when none exists, and does not count a gap", () => {
    const select = vi.fn();
    const add = vi.fn();
    expect(focusRequirement("instruction_or_artefact", [node("g", "prompt", true)], types, select, add)).toBe("added");
    expect(add).toHaveBeenCalledWith("prompt");
    expect(select).not.toHaveBeenCalled();
  });
  it("does nothing for a header-field row", () => {
    expect(focusRequirement("outcome", [], types, vi.fn(), vi.fn())).toBe("none");
  });
});
