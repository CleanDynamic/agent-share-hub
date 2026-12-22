// RT-08: the route's line, a session's tools and a subagent's card as drawn: the connection mark stands with the logo, never instead of it.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { toolsUsedIn } from "@/lib/build/route";
import type { NodeTree } from "@/lib/build/types";

import { RouteBuildContext, RouteLine, SessionTools, SubagentBody, SubagentEyebrow } from "./RouteLine";

afterEach(cleanup);

const KEY = "typed-a0000000-0000-4000-8000-000000000001";
const node = (id: string, type: string, title: string | null, payload: Record<string, unknown>, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position: 1, type, title, note: null, payload: { session: KEY, ...payload } as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;
const ROUTE = [{ role: "harness", ref: "claude-code" }, { role: "tool", ref: "github", connection: "mcp", runs_at: "web" }];

function buildOf(payload: Record<string, unknown>, children: NodeTree[] = []) {
  const steps = buildSteps([node("p1", "prompt", null, { text: "Build it", ...payload }, children)]);
  return { steps, groups: sessionGroups(steps, [], {}, { [KEY]: { tool: "claude-code", model: "Opus 5.5", date: "2026-11-02" } }) };
}

describe("RouteLine", () => {
  it("draws each link's logo and name, the mark after the tool's name, then the model", () => {
    const build = buildOf({ route: ROUTE });
    render(<RouteBuildContext.Provider value={build}><RouteLine step={build.steps[0]} /></RouteBuildContext.Provider>);
    const stops = screen.getAllByTestId("route-stop");
    expect(stops.map((stop) => stop.textContent)).toEqual(["Claude Code", "›GitHubMCP", "›Opus 5.5"]);
    expect(stops.every((stop) => stop.querySelector("[data-mark]"))).toBe(true);
    expect(stops[1].querySelector('[data-mark="mcp"]')).toBeNull();
    expect(screen.getByRole("group", { name: "Route: Claude Code › GitHub (MCP) › Opus 5.5" })).toBeInTheDocument();
  });

  it("draws nothing when it adds nothing, or with no build to read", () => {
    const build = buildOf({});
    const { container } = render(<RouteBuildContext.Provider value={build}><RouteLine step={build.steps[0]} /></RouteBuildContext.Provider>);
    expect(container).toBeEmptyDOMElement();
    cleanup();
    expect(render(<RouteLine step={buildOf({ route: ROUTE }).steps[0]} />).container).toBeEmptyDOMElement();
  });
});

describe("AG-06: the harness's own tools", () => {
  const draw = (payload: Record<string, unknown>, children: NodeTree[] = []) => {
    const build = buildOf(payload, children);
    render(<RouteBuildContext.Provider value={build}><RouteLine step={build.steps[0]} /></RouteBuildContext.Provider>);
  };
  const USED = [{ name: "Read", calls: 2, from: "import" }, { name: "Write", calls: 2, targets: ["letters/C-0147.md"], from: "import" }];

  it("end the line in plain categories, and Show calls opens the calls the import kept", () => {
    draw({ route: ROUTE, tools_used: USED });
    expect(screen.getByTestId("tools-used")).toHaveTextContent("· Used tools: Read files, Write files");
    expect(screen.queryByTestId("calls")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show calls" }));
    expect(screen.getAllByTestId("call-row").map((row) => row.textContent)).toEqual(["Read2 calls", "Writeletters/C-0147.md", "Write1 call"]);
    expect(screen.getByTestId("calls")).toHaveTextContent("4 calls, from the imported session");
    fireEvent.click(screen.getByRole("button", { name: "Hide calls" }));
    expect(screen.queryByTestId("calls")).toBeNull();
  });

  it("have no Show calls when no calls were kept, and stand alone when the route adds nothing", () => {
    draw({ tools_used: [{ name: "Read" }] });
    expect(screen.getByRole("group", { name: "Used tools: Read files" })).toHaveTextContent("Used tools: Read files");
    expect(screen.queryByTestId("route-stop")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("count the agents it started once, with the model they used", () => {
    draw({ tools_used: [...USED, { name: "Agent", calls: 1, from: "import" }] }, [node("s1", "agent_config", "Read it", { subagent: true, model: "Haiku 5.5" }, [], "p1")]);
    const line = screen.getByTestId("route-line");
    expect(line).toHaveTextContent("+ Haiku 5.5 · Subagent");
    expect(line).toHaveTextContent("Used tools: Read files, Write files, 1 delegated agent");
    expect(line).not.toHaveTextContent("1 subagent");
  });
});

it("a session's tools are logos named for a screen reader, with their mark", () => {
  const build = buildOf({ route: ROUTE });
  render(<SessionTools tools={toolsUsedIn(build.steps, build)} />);
  const item = screen.getByRole("listitem", { name: "GitHub (MCP)" });
  expect(item.querySelector("[data-mark]")).not.toBeNull();
  expect(within(item).getByText("MCP")).toBeInTheDocument();
});

it("a subagent's card says its model, its title, its own conversation and what it returned", () => {
  const build = buildOf({}, [node("s1", "agent_config", "Read the rules table", { subagent: true, model: "Haiku 5.5", messages: 9, returned: "five constants" }, [], "p1")]);
  const step = [...build.steps[0].children, ...(build.steps[0].sentWith ?? [])].find((child) => child.id === "s1");
  if (!step) throw new Error("no subagent");
  render(<><SubagentEyebrow step={step} /><SubagentBody step={step} style={{}} full={false} /></>);
  expect(screen.getByTestId("subagent-eyebrow")).toHaveTextContent("Subagent · Haiku 5.5");
  expect(screen.getByText("Read the rules table")).toBeInTheDocument();
  expect(screen.getByText("Its own conversation: 9 messages. Returned five constants.")).toBeInTheDocument();
});
