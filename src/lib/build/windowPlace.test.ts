// WD-01 Part 1: the three header lines of a step window, and its neighbours in List order.

import { describe, expect, it } from "vitest";

import { buildSteps, sessionGroups } from "./graph";
import type { NodeTree } from "./types";
import { placeDate, windowEyebrowOf, windowNeighboursOf, windowOrder, windowPlaceLineOf } from "./windowPlace";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = [], title: string | null = null): NodeTree =>
  ({ id, build_id: "b1", parent_id: parent, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

/** Step 1: code holding a dataset and a repository; steps 2 and 3: prompts in one session. */
const tree = (): NodeTree[] => [
  node("c1", "code", { source: "run()", session: "typed-a" }, 1, null, [node("d1", "dataset", { step: true, description: "Tickets" }, 1, "c1", [], "tickets.csv"), node("r1", "repo", { step: true, url: "https://github.com/a/b" }, 2, "c1", [], "a/b")], "Router"),
  node("p2", "prompt", { text: "Two", session: "typed-a" }, 2),
  node("p3", "prompt", { text: "Three", session: "typed-a" }, 3),
];

const setup = () => {
  const steps = buildSteps(tree());
  const groups = sessionGroups(steps, [], {}, { "typed-a": { tool: "Claude Code", date: "2026-11-02" } });
  const find = (id: string) => windowOrder(steps).find((step) => step.id === id)!;
  return { steps, groups, find };
};

describe("windowPlace", () => {
  it("says a step's number and kind on line 1, and the step it is part of for a tile inside it", () => {
    const { find } = setup();
    expect(windowEyebrowOf(find("p2"))).toBe("2 · Prompt");
    expect(windowEyebrowOf(find("d1"))).toMatch(/^1\.\d · Dataset · Part of Step 1$/);
  });

  it("says the session, tool, date and position on line 3, with a tile inside a step at its step's position", () => {
    const { find, groups } = setup();
    expect(windowPlaceLineOf(find("p3"), groups)).toBe("Session 1 · Claude Code · 2 Nov 2026 · Step 3 of 3");
    expect(windowPlaceLineOf(find("d1"), groups)).toBe("Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 3");
    expect(windowPlaceLineOf(find("p3"), [])).toBe("");
  });

  it("finds neighbours in List order, the tiles inside a step after it, and none past either end", () => {
    const { steps } = setup();
    expect(windowNeighboursOf(steps, "c1").previous).toBeNull();
    expect(windowNeighboursOf(steps, "c1").next?.id).toBe("d1");
    expect(windowNeighboursOf(steps, "r1").next?.id).toBe("p2");
    expect(windowNeighboursOf(steps, "p3").next).toBeNull();
    expect(windowNeighboursOf(steps, "nope")).toEqual({ previous: null, next: null });
  });

  it("writes a date as day, short month and year, and nothing for no date", () => {
    expect(placeDate("2026-11-02")).toBe("2 Nov 2026");
    expect(placeDate(null)).toBe("");
    expect(placeDate("not a date")).toBe("");
  });
});
