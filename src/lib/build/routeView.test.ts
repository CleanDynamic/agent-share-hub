// RT-08: what a step's route says: the tile's line only when it adds something, the panel's rows, the head's models.

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";

import { buildSteps, sessionGroups, type Step } from "./graph";
import { toolsUsedIn, type RouteBuild } from "./route";
import { ROUTE_VIEW_COPY, modelsLineOf, moreModelsOf, routeFactsOf, routeLineOf, routeRowsOf } from "./routeView";
import { stepEdgesOf } from "./stepEdges";
import type { NodeTree } from "./types";

const KEY = "typed-a0000000-0000-4000-8000-000000000001";
const node = (id: string, type: string, position: number, payload: Record<string, unknown>, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;
const subagent = (id: string, model?: string) => node(id, "agent_config", 5, { subagent: true, session: KEY, messages: 9, ...(model ? { model } : null) }, [], "p1");
const prompt = (payload: Record<string, unknown> = {}, children: NodeTree[] = []) => node("p1", "prompt", 1, { text: "Build it", session: KEY, ...payload }, children);
const ROUTE = [{ role: "harness", ref: "claude-code" }, { role: "tool", ref: "github", connection: "mcp", runs_at: "web" }];

function read(payload: Record<string, unknown> = {}, children: NodeTree[] = [], extras: Record<string, unknown> = {}): { step: Step; build: RouteBuild } {
  const steps = buildSteps([prompt(payload, children)]);
  const groups = sessionGroups(steps, [], {}, { [KEY]: { tool: "claude-code", model: "Opus 5.5", date: "2026-11-02", ...extras } });
  return { step: steps[0], build: { steps, groups } };
}
const line = (...args: Parameters<typeof read>) => {
  const { step, build } = read(...args);
  return routeLineOf(step, build);
};

describe("the tile's route line", () => {
  it("is not drawn when the route is the session's harness on the session's model", () => {
    expect(line()).toBeNull();
    expect(line({ settings: { model: "Opus 5.5" } })).toBeNull();
    expect(line({ route: [{ role: "harness", ref: "claude-code" }] })).toBeNull();
  });

  it("stays quiet when the session itself changed model", () => {
    expect(line({}, [], { model_changes: [{ step: "p1", model: "Sonnet 5.5" }] })).toBeNull();
  });

  it("is drawn for the step's own model when its session names none", () => {
    expect(line({ settings: { model: "Opus 5.5" } }, [], { model: null })?.model).toBe("Opus 5.5");
    expect(line({}, [], { model: null })).toBeNull();
  });

  it("is drawn for a tool, another harness, a model of its own and a subagent", () => {
    expect(line({ route: ROUTE })?.stops.map((stop) => stop.name)).toEqual(["Claude Code", "GitHub"]);
    expect(line({ route: [{ role: "harness", ref: "cursor" }, { role: "harness", ref: "claude-code" }] })).not.toBeNull();
    expect(line({ route: [{ role: "harness", ref: "codex" }] })).not.toBeNull();
    expect(line({ settings: { model: "Sonnet 5.5" } })?.model).toBe("Sonnet 5.5");
    expect(line({}, [subagent("s1", "Haiku 5.5"), subagent("s2", "Haiku 5.5")])?.subagents).toEqual([{ model: "Haiku 5.5", count: 2 }]);
  });

  it("counts subagents under their model, and says so when none was named", () => {
    expect(moreModelsOf({ others: [], subagents: [{ model: "Haiku 5.5", count: 2 }, { model: null, count: 1 }] })).toEqual(["+ Haiku 5.5 · 2 subagents", "+ 1 subagent"]);
  });
});

describe("the panel's rows", () => {
  it("are Harness, Through, Model and Subagents, with the connection and where it ran", () => {
    const { step, build } = read({ route: ROUTE }, [subagent("s1", "Haiku 5.5"), subagent("s2", "Haiku 5.5")]);
    const facts = routeFactsOf(step, build);
    expect(routeRowsOf(facts).map(({ label, name, connection, note }) => [label, name, connection, note])).toEqual([
      ["Harness", "Claude Code", undefined, undefined],
      ["Through", "GitHub", "mcp", ROUTE_VIEW_COPY.remote],
      ["Model", "Opus 5.5", undefined, undefined],
      ["Subagents", "Haiku 5.5 × 2", undefined, undefined],
    ]);
    expect(modelsLineOf(facts, "Opus 5.5")).toBe("Opus 5.5 and Haiku 5.5");
  });

  it("list the outer harness first", () => {
    const { step, build } = read({ route: [{ role: "harness", ref: "cursor" }, { role: "harness", ref: "claude-code" }] });
    expect(routeRowsOf(routeFactsOf(step, build)).filter((row) => row.label === "Harness").map((row) => row.name)).toEqual(["Cursor", "Claude Code"]);
  });
});

it("a subagent is no input of its step", () => {
  const { step, build } = read({}, [subagent("s1", "Haiku 5.5")]);
  expect(stepEdgesOf(step, { steps: build.steps, names: {} }).inputs).toEqual([]);
});

describe("a session's tools", () => {
  it("are each named once, in the order used", () => {
    const { step, build } = read({ route: [...ROUTE, { role: "tool", ref: "figma" }, { role: "tool", ref: "github", connection: "mcp", runs_at: "web" }] });
    expect(toolsUsedIn([step], build).map((stop) => [stop.name, stop.connection])).toEqual([["GitHub", "mcp"], ["Figma", undefined]]);
  });
});
