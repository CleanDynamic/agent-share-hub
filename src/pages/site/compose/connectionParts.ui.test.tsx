// AG-06: More detail on "How was it connected?": the four parts, filled by the choice, and the choice following them.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConnectionPartsFields } from "./ConnectionPartsFields";
import { AddToolDialog } from "./AddToolDialog";
import { ToolsUsedField } from "./ToolsUsedField";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

afterEach(cleanup);

const pick = (label: string, option: string) => {
  fireEvent.keyDown(screen.getByRole("button", { name: new RegExp(label) }), { key: "Enter" });
  fireEvent.click(screen.getByRole("menuitemradio", { name: option }));
};

describe("More detail", () => {
  it("opens on what the choice filled, and adds the sign-in", () => {
    const onAdd = vi.fn();
    render(<AddToolDialog open onOpenChange={vi.fn()} onAdd={onAdd} seed={{ service: "GitHub" }} start="connection" />);
    fireEvent.click(screen.getByRole("button", { name: "MCP server" }));
    fireEvent.click(screen.getByRole("radio", { name: "Remote (HTTP)" }));
    expect(screen.queryByTestId("connection-parts")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More detail" }));
    const parts = within(screen.getByTestId("connection-parts"));
    expect(parts.getByRole("button", { name: /Called as/ })).toHaveTextContent("MCP");
    expect(parts.getByRole("button", { name: /Ran at/ })).toHaveTextContent("Remote");
    expect(parts.getByRole("button", { name: /Signed in with/ })).toHaveTextContent("Not said");
    pick("Signed in with", "OAuth");
    expect(screen.getByRole("button", { name: "MCP server" })).toHaveAttribute("aria-pressed", "true");
    pick("Called as", "CLI");
    expect(screen.getByRole("button", { name: "Command-line interface" })).toHaveAttribute("aria-pressed", "true");
  });

  it("offers a copy by hand only where it was already said", () => {
    const { rerender } = render(<ConnectionPartsFields parts={{}} onChange={vi.fn()} phone={false} />);
    fireEvent.keyDown(screen.getByRole("button", { name: /Called as/ }), { key: "Enter" });
    expect(screen.queryByRole("menuitemradio", { name: "Manual copy and paste" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    rerender(<ConnectionPartsFields parts={{ called_as: "manual" }} onChange={vi.fn()} phone={false} />);
    expect(screen.getByRole("button", { name: /Called as/ })).toHaveTextContent("Manual copy and paste");
  });
});

describe("Tools used, in a step's window", () => {
  it("picks from the harness's own list, without the tools that start an agent", () => {
    const KEY = "typed-a0000000-0000-4000-8000-000000000001";
    const tree = [{ id: "p1", build_id: "b", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload: { session: KEY, text: "Go", tools_used: [{ name: "Read", calls: 3, from: "import" }] }, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }] as unknown as NodeTree[];
    const steps = buildSteps(tree);
    const onChange = vi.fn();
    render(<ToolsUsedField step={steps[0]} build={{ steps, groups: sessionGroups(steps, [], {}, { [KEY]: { tool: "claude-code", model: "Opus 5.5", date: "2026-11-02" } }) }} phone={false} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole("button", { name: /Add a tool/ }), { key: "Enter" });
    const names = screen.getAllByRole("menuitemradio").map((item) => item.textContent);
    expect(names).toContain("Bash · Shell");
    expect(names.some((name) => /^(Agent|Task|Read) ·/.test(name ?? ""))).toBe(false);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Bash · Shell" }));
    expect(onChange).toHaveBeenCalledWith([{ name: "Read", calls: 3, from: "import" }, { name: "Bash" }]);
    fireEvent.click(screen.getByRole("button", { name: "Remove Bash" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Read" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
