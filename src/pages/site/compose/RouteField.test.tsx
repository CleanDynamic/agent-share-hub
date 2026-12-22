// RT-05 Part 3: the Route row: its links, adding one through the tool picker, moving and removing.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Json } from "@/integrations/supabase/types";
import * as customEntries from "@/lib/build/customEntries";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { ROUTE_COPY, RouteField } from "./RouteField";

afterEach(cleanup);

const node = (id: string, type: string, position: number, payload: Record<string, unknown>): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type, title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

function open(payload: Record<string, unknown> = {}) {
  const steps = buildSteps([node("p1", "prompt", 1, { text: "Build it", tool: "Claude Code", ...payload }), node("gh", "integration", 2, { step: true, service: "GitHub", connection: "mcp" })]);
  const onChange = vi.fn();
  render(<RouteField step={steps[0]} build={{ steps, groups: sessionGroups(steps, [], {}) }} phone={false} onChange={onChange} />);
  return onChange;
}
const links = () => screen.queryAllByTestId("route-link");
const choose = (name: string, item: string) => {
  fireEvent.keyDown(screen.getByRole("button", { name: ROUTE_COPY.menu(name) }), { key: "Enter" });
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
};
const pick = (label: string, words: string) => {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(label) }));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: words } });
  fireEvent.click(within(screen.getByRole("listbox")).getAllByRole("option")[0]);
};

describe("the Route row", () => {
  it("lists the links with their connection and kind", () => {
    open({ uses: [{ kind: "tool", node_id: "gh" }] });
    expect(links().map((row) => row.dataset.role)).toEqual(["harness", "tool"]);
    expect(within(links()[1]).getByText("MCP")).toBeInTheDocument();
    expect(within(links()[1]).getByText("GitHub")).toBeInTheDocument();
  });

  it("adds a tool the build has a tile for as that tile", () => {
    const onChange = open();
    fireEvent.click(screen.getByRole("button", { name: ROUTE_COPY.add }));
    pick(ROUTE_COPY.pick.tool, "GitHub");
    expect(onChange).toHaveBeenLastCalledWith([{ role: "harness", ref: "claude-code" }, { role: "tool", ref: "gh" }]);
  });

  // RT-11: a server the registry doesn't list reaches the row as an entry, not a name; the build's tile for it still wins.
  it("adds a custom server the build has a tile for as that tile", () => {
    const blender = { custom: true, kind: "server", name: "Blender MCP" } as const;
    vi.spyOn(customEntries, "useOwnEntries").mockReturnValue([blender]);
    const steps = buildSteps([node("p1", "prompt", 1, { text: "Build it", tool: "Claude Code" }), node("bl", "integration", 2, { step: true, service: blender, connection: "mcp", runs_at: "local" })]);
    const onChange = vi.fn();
    render(<RouteField step={steps[0]} build={{ steps, groups: sessionGroups(steps, [], {}) }} phone={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: ROUTE_COPY.add }));
    pick(ROUTE_COPY.pick.tool, "Blender MCP");
    expect(onChange).toHaveBeenLastCalledWith([{ role: "harness", ref: "claude-code" }, { role: "tool", ref: "bl" }]);
  });

  it("puts a harness outside another: added, then moved up", () => {
    const onChange = open();
    fireEvent.click(screen.getByRole("button", { name: ROUTE_COPY.add }));
    fireEvent.click(screen.getByRole("radio", { name: ROUTE_COPY.roles.harness }));
    pick(ROUTE_COPY.pick.harness, "Goose");
    choose("Goose", ROUTE_COPY.up);
    expect(onChange).toHaveBeenLastCalledWith([{ role: "harness", ref: "goose" }, { role: "harness", ref: "claude-code" }]);
    // Back to what the session says: the step's own route comes off.
    choose("Goose", ROUTE_COPY.remove);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
