// RT-05: a step's route: read from the build, read from the step, a harness inside a harness, and kept right as Tool tiles come and go.

import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertNode = vi.fn();
const deleteNode = vi.fn();
vi.mock("./nodes", () => ({ upsertNode: (...a: unknown[]) => upsertNode(...a), deleteNode: (...a: unknown[]) => deleteNode(...a), getNodeTree: vi.fn(), reorderNodes: vi.fn() }));

import type { Json } from "@/integrations/supabase/types";

import { rewriteDeploymentRefs } from "./deployment";
import { addRouteTool, addUse, buildSteps, removeUse, sessionGroups, setAgentSetup, type Step } from "./graph";
import { dropNodes, type RemovableNodes } from "./removeNodes";
import { routeLabel, routeOf, routeToStore, type RouteBuild } from "./route";
import { cleanExtras } from "./tileExtras";
import type { BuildNode, NodeTree } from "./types";

const KEY = "typed-a0000000-0000-4000-8000-000000000001";
const node = (id: string, type: string, position: number, payload: Record<string, unknown>, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;
const github = node("gh", "integration", 9, { step: true, service: "GitHub", connection: "mcp", runs_at: "web", server: { official: true }, session: KEY });
const figma = node("fg", "integration", 10, { step: true, service: "Figma", connection: "app", session: KEY });
/** Goose is in no list, so it is a custom entry. */
const GOOSE = { custom: true as const, kind: "harness" as const, name: "Goose" };
const prompt = (payload: Record<string, unknown> = {}, children: NodeTree[] = []) => node("p1", "prompt", 1, { text: "Build it", session: KEY, ...payload }, children);

const buildOf = (tree: NodeTree[]): RouteBuild & { step: (id: string) => Step } => {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, [], {}, { [KEY]: { tool: "claude-code", model: "Opus 5.5", date: "2026-11-02" } });
  const every = (list: readonly Step[]): Step[] => list.flatMap((step) => [step, ...every(step.children), ...every(step.sentWith ?? [])]);
  return { steps, groups, step: (id) => every(steps).find((step) => step.id === id) as Step };
};
const names = (tree: NodeTree[], id = "p1") => {
  const build = buildOf(tree);
  return routeOf(build.step(id), build).map((stop) => stop.name);
};

beforeEach(() => {
  upsertNode.mockReset().mockImplementation(async (row: unknown) => row);
  deleteNode.mockReset().mockResolvedValue(undefined);
});

describe("routeOf with no route of the step's own", () => {
  it("is the session's harness alone when it uses no tool", () => {
    expect(names([prompt()])).toEqual(["Claude Code"]);
  });

  it("is the harness, then each Tool tile in the order used, then those sent with it, each once", () => {
    const sent = { ...figma, id: "fg2", parent_id: "p1", position: 1 };
    const tree = [prompt({ uses: [{ kind: "tool", node_id: "fg" }, { kind: "tool", node_id: "gh" }] }, [sent]), github, figma];
    const build = buildOf(tree);
    const route = routeOf(build.step("p1"), build);
    expect(route.map((stop) => [stop.role, stop.nodeId ?? stop.toolId])).toEqual([["harness", "claude-code"], ["tool", "fg"], ["tool", "gh"], ["tool", "fg2"]]);
    expect(route[2]).toMatchObject({ connection: "mcp", runs_at: "web", server: { official: true } });
  });

  it("starts at an agent's own harness, and has none for an agent built in code", () => {
    expect(names([node("a", "agent_config", 1, { system_prompt: "", model: "Opus 5.5", harness: "codex", session: KEY })], "a")).toEqual(["Codex"]);
    expect(names([node("a", "agent_config", 1, { system_prompt: "", model: "Opus 5.5", built_in_code: true, session: KEY })], "a")).toEqual([]);
  });

  it("names a harness no list knows as a custom entry", () => {
    const steps = buildSteps([node("p1", "prompt", 1, { text: "x", tool: "My harness" })]);
    const build = { steps, groups: sessionGroups(steps, [], {}) };
    expect(routeOf(steps[0], build)).toMatchObject([{ role: "harness", name: "My harness", toolId: null, custom: { custom: true, kind: "harness" } }]);
  });
});

describe("routeOf with a route", () => {
  const route = [{ role: "harness", ref: GOOSE }, { role: "harness", ref: "claude-code" }, { role: "tool", ref: "gh" }, { role: "host", ref: "openrouter" }];

  it("reads the step's own, a harness inside a harness first to last", () => {
    expect(names([prompt({ route }), github])).toEqual(["Goose", "Claude Code", "GitHub", "OpenRouter"]);
  });

  it("leaves out a link whose tile has gone", () => {
    expect(names([prompt({ route })])).toEqual(["Goose", "Claude Code", "OpenRouter"]);
  });

  it("lets a link's own connection win over its tile's, without taking the tile's server", () => {
    const build = buildOf([prompt({ route: [{ role: "tool", ref: "gh", connection: "cli" }] }), github]);
    const [stop] = routeOf(build.step("p1"), build);
    expect(stop.connection).toBe("cli");
    expect(stop.server).toBeUndefined();
    expect(stop.runs_at).toBeUndefined();
  });

  it("reads as words, the model last", () => {
    const build = buildOf([prompt({ uses: [{ kind: "tool", node_id: "gh" }] }), github, figma]);
    expect(routeLabel(routeOf(build.step("p1"), build), "claude-opus-5-5")).toBe("Claude Code › GitHub (MCP) › Opus 5.5");
    expect(routeLabel(routeOf(build.step("p1"), build))).toBe("Claude Code › GitHub (MCP)");
  });

  it("is not stored when it says only what the build says", () => {
    const build = buildOf([prompt()]);
    expect(routeToStore([{ role: "harness", ref: "claude-code" }], build.step("p1"), build)).toBeNull();
    expect(routeToStore([{ role: "harness", ref: GOOSE }, { role: "harness", ref: "claude-code" }], build.step("p1"), build)).toHaveLength(2);
  });
});

describe("the stored shape", () => {
  it("reads an old payload with no new key on the step", () => {
    const step = buildSteps([prompt()])[0];
    for (const key of ["route", "servedBy", "ranAs"]) expect(key in step).toBe(false);
    expect(buildSteps([node("p", "prompt", 1, { text: "x", route: "nonsense", served_by: 4 })])[0]).not.toHaveProperty("route");
  });

  it("is cleaned for a prompt, an agent and code, and loses any secret it holds", () => {
    const key = "r8_9fKqXv2LmN0pQrStUvWxYz1234567890abcd";
    const raw = [{ role: "tool", ref: { custom: true, kind: "server", name: "mine", link: `https://mcp.example.com/sse?token=${key}` }, connection: "mcp", runs_at: "web", junk: 1 }, { role: "model", ref: "x" }, { role: "tool", ref: "" }];
    for (const type of ["prompt", "agent_config", "code"]) {
      const { route } = cleanExtras(type, { route: raw }) as { route: unknown[] };
      expect(route).toHaveLength(1);
      expect(JSON.stringify(route)).not.toContain("9fKqXv2");
      expect(JSON.stringify(route)).not.toContain("junk");
    }
    expect(cleanExtras("prompt", { route: [], served_by: "replicate", ran_as: "claude-opus-5-5" })).toEqual({ route: null, served_by: "replicate", ran_as: "claude-opus-5-5" });
    expect(buildSteps([prompt({ served_by: "replicate", ran_as: "claude-opus-5-5" })])[0]).toMatchObject({ servedBy: "replicate", ranAs: "claude-opus-5-5" });
  });

  it("follows a tile that is duplicated with the step", () => {
    const copied = rewriteDeploymentRefs({ route: [{ role: "tool", ref: "gh" }, { role: "harness", ref: GOOSE }], served_by: "gh" }, new Map([["gh", "gh2"]]));
    expect(copied).toEqual({ route: [{ role: "tool", ref: "gh2" }, { role: "harness", ref: GOOSE }], served_by: "gh2" });
  });
});

describe("Tool tiles coming and going", () => {
  const own = [{ role: "harness", ref: GOOSE }];
  const routeIn = (row: BuildNode) => (row.payload as Record<string, unknown>).route;

  it("adding one to a step puts it on the step's own route, and writes no route on a step with none", async () => {
    const steps = buildSteps([prompt({ route: own }), github]);
    expect(routeIn(await addUse(prompt({ route: own }), { kind: "tool", node_id: "gh" }, steps))).toEqual([...own, { role: "tool", ref: "gh" }]);
    expect(routeIn(await addUse(prompt(), { kind: "tool", node_id: "gh" }, steps))).toBeUndefined();
    expect(routeIn(await addRouteTool(prompt({ route: own }), "gh"))).toHaveLength(2);
    const with_ = prompt({ route: [...own, { role: "tool", ref: "gh" }], uses: [{ kind: "tool", node_id: "gh" }] });
    expect(routeIn(await removeUse(with_, { kind: "tool", node_id: "gh" }))).toEqual(own);
  });

  it("an agent's own route follows the tools it could call", async () => {
    const agent = node("a", "agent_config", 1, { system_prompt: "", model: "Opus 5.5", route: [...own, { role: "tool", ref: "gh" }], tools: [{ tool_ref: "gh" }] });
    expect(routeIn(await setAgentSetup(agent, { model: "Opus 5.5", toolRefs: ["fg"] }))).toEqual([...own, { role: "tool", ref: "fg" }]);
  });

  it("removing one takes it off every route that names it, and off nothing else", async () => {
    let tree = [prompt({ route: [...own, { role: "tool", ref: "gh" }, { role: "tool", ref: "github" }] }), node("p2", "prompt", 2, { text: "Next", route: [{ role: "tool", ref: "gh" }] }), node("p3", "prompt", 3, { text: "Last", route: own }), github];
    const nodes: RemovableNodes = {
      current: () => tree,
      record: (id, row) => {
        tree = row ? tree.map((old) => (old.id === id ? { ...old, ...row } : old)) : tree.filter((old) => old.id !== id);
      },
    };
    await dropNodes(nodes, ["gh"]);
    expect(tree.map((row) => row.id)).toEqual(["p1", "p2", "p3"]);
    expect(routeIn(tree[0])).toEqual([...own, { role: "tool", ref: "github" }]);
    expect("route" in (tree[1].payload as object)).toBe(false);
    expect(upsertNode).toHaveBeenCalledTimes(2);
  });
});
