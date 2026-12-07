// SW-01 P3: a step's model and effort are its own override, else the nearest earlier override in its session, else the session's.

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";

import { effectiveSettings, modelsRunOn, sessionApprovals } from "./effectiveSettings";
import { buildSteps, sessionGroups } from "./graph";
import { sessionOrderOf, sessionsMetaOf, type Making } from "./making";
import type { NodeTree } from "./types";

const A = "typed-a0000000-0000-4000-8000-000000000001";
const B = "typed-a0000000-0000-4000-8000-000000000002";

function node(id: string, type: string, payload: Record<string, unknown>, position: number, children: NodeTree[] = [], parent: string | null = null): NodeTree {
  return { id, build_id: "b", parent_id: parent, type, title: null, note: null, payload: payload as Json, position, source_ref: null, event_id: null, is_gap: false, created_at: "2026-11-04T09:00:00Z", children } as NodeTree;
}

const prompt = (id: string, session: string, position: number, extra: Record<string, unknown> = {}) => node(id, "prompt", { text: `Prompt ${id}`, session, ...extra }, position);

const making = (meta: Record<string, Record<string, unknown>> = {}): Making =>
  ({
    sessions: [],
    session_order: [A, B],
    sessions_meta: {
      [A]: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-11-02", effort: "high", ...meta[A] },
      [B]: { tool: "claude", model: "Opus 5.5", date: "2026-11-03", ...meta[B] },
    },
  }) as unknown as Making;

function source(tree: NodeTree[], made: Making = making()) {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, [], {}, sessionsMetaOf(made), sessionOrderOf(made));
  return { steps, groups };
}

describe("effectiveSettings", () => {
  it("with no override, every step reads the session's model and effort", () => {
    const built = source([prompt("p1", A, 1), prompt("p2", A, 2)]);
    const read = effectiveSettings(built, "p2");
    expect(read).toMatchObject({ tool: "Claude Code", model: "Sonnet 5.5", modelFrom: "session", effort: "high", effortFrom: "session", carriedFrom: {} });
  });

  it("a stored model equal to the session's is no override (an imported prompt carries its session's)", () => {
    const built = source([prompt("p1", A, 1, { model: "Sonnet 5.5" })]);
    expect(effectiveSettings(built, "p1")).toMatchObject({ model: "Sonnet 5.5", modelFrom: "session" });
  });

  it("one override is the step's own and carries to the prompts after it", () => {
    const built = source([prompt("p1", A, 1), prompt("p2", A, 2, { settings: { model: "Opus 5.5", effort: "low" } }), prompt("p3", A, 3)]);
    expect(effectiveSettings(built, "p1")).toMatchObject({ model: "Sonnet 5.5", modelFrom: "session" });
    expect(effectiveSettings(built, "p2")).toMatchObject({ model: "Opus 5.5", modelFrom: "step", effort: "low", effortFrom: "step" });
    expect(effectiveSettings(built, "p3")).toMatchObject({ model: "Opus 5.5", modelFrom: "carried", effort: "low", effortFrom: "carried", carriedFrom: { model: "Step 2", effort: "Step 2" } });
    expect(effectiveSettings(built, "p3")).toMatchObject({ sessionModel: "Sonnet 5.5", sessionEffort: "high" });
  });

  it("two overrides: the nearest earlier one wins", () => {
    const built = source([prompt("p1", A, 1, { settings: { model: "Opus 5.5" } }), prompt("p2", A, 2), prompt("p3", A, 3, { model: "Haiku 5.5" }), prompt("p4", A, 4)]);
    expect(effectiveSettings(built, "p2")).toMatchObject({ model: "Opus 5.5", carriedFrom: { model: "Step 1" } });
    expect(effectiveSettings(built, "p4")).toMatchObject({ model: "Haiku 5.5", modelFrom: "carried", carriedFrom: { model: "Step 3" } });
  });

  it("an override in another session does not count", () => {
    const built = source([prompt("p1", B, 1, { settings: { model: "Haiku 5.5", effort: "max" } }), prompt("p2", A, 2)]);
    const read = effectiveSettings(built, "p2");
    expect(read).toMatchObject({ model: "Sonnet 5.5", modelFrom: "session", effort: "high", effortFrom: "session", carriedFrom: {} });
  });

  it("an unknown id reads nothing", () => {
    expect(effectiveSettings(source([prompt("p1", A, 1)]), "nope")).toBeNull();
  });
});

describe("modelsRunOn", () => {
  it("counts every model the build's steps ran on, the overrides included, once each, leaving out an excluded one", () => {
    const built = source([prompt("p1", A, 1), prompt("p2", A, 2, { settings: { model: "Opus 5.5" } }), prompt("p3", B, 3)]);
    expect(modelsRunOn(built)).toEqual(["Sonnet 5.5", "Opus 5.5"]);
    expect(modelsRunOn(built, ["opus 5.5"])).toEqual(["Sonnet 5.5"]);
  });
});

describe("sessionApprovals", () => {
  const tree = [node("ag", "agent_config", { session: A, approval_mode: "full", system_prompt: "x" }, 1, [node("job", "prompt", { text: "job" }, 1, [], "ag")]), node("lone", "agent_config", { approval_mode: "every" }, 2)];

  it("reads the session's approvals for every step in it, a piece inside included", () => {
    const meta = sessionsMetaOf(making({ [A]: { approval_mode: "risky" } }));
    expect(sessionApprovals(tree, meta, "ag")).toEqual({ mode: "risky", from: "session" });
    expect(sessionApprovals(tree, meta, "job")).toEqual({ mode: "risky", from: "session" });
  });

  it("falls back to the agent's own when the session says nothing", () => {
    const meta = sessionsMetaOf(making());
    expect(sessionApprovals(tree, meta, "ag")).toEqual({ mode: "full", from: "agent" });
    expect(sessionApprovals(tree, meta, "lone")).toEqual({ mode: "every", from: "agent" });
    expect(sessionApprovals(tree, meta, "job")).toBeNull();
  });
});
