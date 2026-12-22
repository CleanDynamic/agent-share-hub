// AG-07 Part 4: a reader's window on an agent has the same four blocks, no Answer link and nothing that is "Not recorded".
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";

import { buildSteps, sessionGroups } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import { DetailsPanel as Panel } from "@/pages/site/compose/DetailsPanel";

import { PartWindow } from "./PartWindow";

/** The panel with only what an agent's four blocks read. */
const DetailsPanel = Panel as unknown as ComponentType<Record<string, unknown>>;

const node = (payload: object): NodeTree => ({ id: "a", build_id: "b", type: "agent_config", parent_id: null, position: 0, payload, title: "Letter drafter", note: null, media_id: null, source_ref: null, visibility: "public", created_at: "", children: [] }) as unknown as NodeTree;
const AGENT = { harness: "claude-code", model: "Haiku 5.5", system_prompt: "Draft a one-page letter.", memory: "Past letters" };

const open = (payload: object, audience?: "maker") => {
  const tree = [node(payload)];
  const steps = buildSteps(tree);
  render(<PartWindow tree={tree} steps={steps} groups={sessionGroups(steps, [], {})} open="node:a" audience={audience} onClose={vi.fn()} onGo={vi.fn()} />);
};
const blocks = () => screen.getAllByTestId("agent-block").map((block) => block.getAttribute("data-section"));

describe("the build page's window on an agent", () => {
  it("shows what is said, in order, and never an Answer link or Not recorded", () => {
    open({ ...AGENT, output: "A letter" });
    expect(blocks()).toEqual(["setup", "work", "output"]);
    const body = screen.getByTestId("part-body");
    expect(body.textContent).not.toContain("ot recorded");
    expect(within(body).queryByRole("button", { name: "Answer" })).toBeNull();
    fireEvent.click(within(body).getByRole("button", { name: "Show the instructions" }));
    expect(screen.getByTestId("panel-instructions").textContent).toBe("Draft a one-page letter.");
  });

  it("says Not shared, and keeps the rest behind one link that names it", () => {
    open({ ...AGENT, answer_state: { output: "not_shared" } });
    expect(blocks()).toEqual(["setup", "work", "output"]);
    expect(screen.getByTestId("details-output").textContent).toBe("Not shared");
    const more = screen.getByRole("button", { name: "1 more: memory" });
    expect(screen.queryByText("Past letters")).toBeNull();
    fireEvent.click(more);
    expect(screen.getByText("Past letters")).toBeTruthy();
  });
});

describe("the composer's panel on an agent", () => {
  const view = (payload: object): object =>
    ({ kind: "agent", id: "a", number: "5", name: "Letter drafter", defaultName: "Agent 5", model: "Haiku 5.5", version: 1, runs: null, inside: "", insideRows: [], instructions: AGENT.system_prompt, parent: null, uses: [], options: [], goesInto: [], setup: { harness: "claude-code", models: [{ model: "Haiku 5.5", role: "main" }], tools: [], memory: "Past letters" }, sessionReach: { number: 8 }, deploymentTree: [node(payload)], payload });

  it("shows all four, what is not recorded, and Answer under Output", async () => {
    const onAnswer = vi.fn();
    render(<DetailsPanel phone={false} view={view(AGENT)} onAnswer={onAnswer} onEdit={vi.fn()} />);
    expect(screen.getAllByTestId("details-section").map((section) => section.getAttribute("data-section"))).toEqual(["setup", "access", "work", "output"]);
    expect(screen.getByTestId("details-line").textContent).toBe("Agent 5 · v1 · Session 8");
    expect(screen.queryByTestId("details-add")).toBeNull();
    const output = screen.getByTestId("details-output");
    expect(output.textContent).toContain("Not recorded");
    fireEvent.click(within(output).getByRole("button", { name: "Answer" }));
    expect(onAnswer).toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "1 more: memory" }));
    expect(screen.getByText("Past letters")).toBeTruthy();
  });
});
