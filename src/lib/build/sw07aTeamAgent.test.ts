// SW-07a Part 1: a team agent makes each of its three answers its own on its own. Each override is its own key, as a session's
// approvals are; a missing key follows the team. An agent SW-07 saved with all three its own keeps reading as it did.
// Answer 2: an agent with no approvals says "Not recorded" in the builder's review only; the build page leaves it out.

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";
import { teamAgentChanges } from "@/pages/site/compose/tileEdits";

import { agentBehaviourOf, behaviourPatch, ownedOf, type AgentBehaviour } from "./agentBehaviour";
import { buildSteps } from "./graph";
import { sessionReaderSections } from "./sessionReader";
import type { NodeTree } from "./types";

function node(id: string, type: string, payload: Record<string, unknown>, children: NodeTree[] = [], parent: string | null = null): NodeTree {
  return { id, build_id: "b", parent_id: parent, position: 1, type, title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00Z", children } as NodeTree;
}

const TEAM = { starts: [{ on: "schedule", detail: "Hourly" }], finishes: { how: "goal" }, at_once: 3 };
const teamOf = (agent: Record<string, unknown>, team: Record<string, unknown> = TEAM) => node("t", "team", team, [node("a", "agent_config", { model: "Opus 5.5", ...agent }, [], "t")]);
const agentStep = (tree: NodeTree) => buildSteps([tree])[0].children[0];

describe("a team agent's answers, one at a time", () => {
  it("changing only when it starts leaves its finish and how many at once following the team", () => {
    const payload = { starts: [{ on: "asked" }] };
    expect(ownedOf(payload)).toEqual({ starts: true, finishes: false, atOnce: false });
    expect(agentBehaviourOf(payload, TEAM)).toEqual({ starts: [{ on: "asked" }], finishes: { ends: ["condition"], condition: "A goal was reached" }, atOnce: 3 });
    expect(agentStep(teamOf(payload)).behaviour).toEqual({ starts: [{ on: "asked" }], finishes: { ends: ["condition"], condition: "A goal was reached" }, atOnce: 3 });
  });

  it("changing the team's finish afterwards reaches the agent", () => {
    const step = agentStep(teamOf({ starts: [{ on: "asked" }] }, { ...TEAM, finishes: { how: "condition", detail: "the tests pass" } }));
    expect(step.behaviour?.finishes).toEqual({ ends: ["condition"], condition: "the tests pass" });
    expect(step.behaviour?.atOnce).toBe(3);
  });

  it("the stored patch takes off each key it follows and keeps each it owns", () => {
    const said: AgentBehaviour = { starts: [{ on: "asked" }], finishes: { ends: ["condition"], condition: "A goal was reached" }, atOnce: 3 };
    expect(behaviourPatch(said, { starts: true, finishes: false, atOnce: false })).toEqual({ starts: [{ on: "asked" }], schedule_ends: null, finishes: null, at_once: null });
    // Its own "One" is 1; following the count while both others are its own is 0.
    expect(behaviourPatch({ ...said, atOnce: null }, { starts: true, finishes: false, atOnce: true }).at_once).toBe(1);
    expect(behaviourPatch(said, { starts: true, finishes: true, atOnce: false }).at_once).toBe(0);
    expect(ownedOf({ starts: [{ on: "asked" }], finishes: { how: "once" }, at_once: 0 })).toEqual({ starts: true, finishes: true, atOnce: false });
    expect(agentBehaviourOf({ starts: [{ on: "asked" }], at_once: 1 }, TEAM)).toEqual({ starts: [{ on: "asked" }], finishes: { ends: ["condition"], condition: "A goal was reached" }, atOnce: null });
  });

  it("Use the team's answer puts back one answer and writes nothing for the other two", () => {
    const payload = { starts: [{ on: "event", detail: "A new ticket" }], finishes: { how: "once" }, at_once: 2 };
    const next: AgentBehaviour = { starts: [{ on: "event", detail: "A new ticket" }], finishes: { ends: ["condition"], condition: "A goal was reached" }, atOnce: 2 };
    expect(teamAgentChanges(payload, next, { starts: true, finishes: false, atOnce: true })).toEqual({ finishes: null });
    expect(agentBehaviourOf({ starts: payload.starts, at_once: 2 }, TEAM)).toEqual(next);
  });

  it("an agent SW-07 saved with all three its own reads as before, and saving it unchanged writes nothing", () => {
    // SW-07's Change made all three its own; one at a time was no `at_once` key.
    const payload = { starts: [{ on: "event", detail: "A new ticket" }], finishes: { how: "once" } };
    expect(ownedOf(payload)).toEqual({ starts: true, finishes: true, atOnce: true });
    const before = agentBehaviourOf(payload);
    expect(agentBehaviourOf(payload, TEAM)).toEqual(before);
    expect(agentStep(teamOf(payload)).behaviour).toEqual({ starts: [{ on: "event", detail: "A new ticket" }], finishes: { ends: ["returns"] }, atOnce: null });
    expect(teamAgentChanges(payload, before, { starts: true, finishes: true, atOnce: true })).toBeNull();
    // Changing its start alone leaves its other keys as stored.
    expect(teamAgentChanges(payload, { ...before, starts: [{ on: "asked" }] }, { starts: true, finishes: true, atOnce: true })).toEqual({ starts: [{ on: "asked" }] });
  });
});

describe("approvals not recorded (answer 2)", () => {
  it("the build page leaves a session's approvals out when none were recorded", () => {
    const sections = sessionReaderSections({ tool: "claude-code", extras: {} });
    expect(sections.map((section) => section.key)).not.toContain("approvals");
    expect(JSON.stringify(sections)).not.toContain("Not recorded");
  });
});
