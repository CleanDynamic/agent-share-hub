import { describe, expect, it } from "vitest";

import { countSaid, type AgentCount } from "./agentCounts";
import { buildSteps, stepRunsLabel } from "./graph";
import { teamLineOf } from "./tileLines";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: object, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", type, title: id, payload, position: 0, parent_id: parent, children }) as unknown as NodeTree;
const one = (nodes: NodeTree[]) => buildSteps(nodes)[0];

describe("LP-01: a count says what it counts", () => {
  it("has its own words for each count, one or many", () => {
    expect(countSaid("setups", 2)).toBe("2 setups");
    expect(countSaid("setups", 1)).toBe("1 setup");
    expect(countSaid("started", 20)).toBe("20 agents started");
    expect(countSaid("started", 1)).toBe("1 agent started");
    expect(countSaid("limit", 10)).toBe("At most 10 at once");
    expect(countSaid("ran", 4)).toBe("4 ran at once");
  });

  it("keeps Chosen during the run and Not recorded as words, and says nothing for a count nobody stored", () => {
    expect(countSaid("ran", "not_recorded")).toBe("How many ran at once: Not recorded");
    expect(countSaid("limit", "run")).toBe("Limit at once: Chosen during the run");
    expect(countSaid("ran", null)).toBeNull();
    expect(countSaid("started", undefined)).toBeNull();
  });

  it("never says two counts the same way", () => {
    const counts: AgentCount[] = ["setups", "started", "limit", "ran"];
    for (const value of [4, "run", "not_recorded"] as const) expect(new Set(counts.map((count) => countSaid(count, value))).size).toBe(4);
  });
});

describe("LP-01: an agent's and a team's counts", () => {
  it("says the limit as a limit, beside how many ran, and neither stands in for the other", () => {
    expect(stepRunsLabel(one([node("a", "agent_config", { at_once: 4, at_once_limit: 10 })]))).toBe("4 ran at once · At most 10 at once");
    expect(stepRunsLabel(one([node("a", "agent_config", { at_once_limit: 10 })]))).toBe("At most 10 at once");
    expect(stepRunsLabel(one([node("a", "agent_config", { at_once: 4 })]))).toBe("4 ran at once");
  });

  it("an agent that only says how many it started says nothing of how many at once", () => {
    const step = one([node("a", "agent_config", { tools_used: [{ name: "Agent", calls: 20 }] })]);
    expect(step.toolsUsed).toBeTruthy();
    expect(stepRunsLabel(step)).not.toMatch(/at once/);
  });

  it("a team of one setup that ran many times says both counts", () => {
    expect(teamLineOf(one([node("t", "team", {}, [node("w", "agent_config", { at_once: 120 }, [], "t")])]))).toBe("1 setup · 120 ran at once");
  });
});
