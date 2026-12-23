import type { ComponentType } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanExtras } from "@/lib/build/tileExtras";
import { ACCESS_COPY } from "@/lib/build/accessLines";
import { approvalsPatch } from "@/lib/build/agentFields";
import type { NodeTree } from "@/lib/build/types";

import { AddCheckDialog, CHECK_DIALOG_COPY } from "./AddCheckDialog";
import { DetailsPanel as Panel } from "./DetailsPanel";
import { AddAgentDialog, AGENT_DIALOG_COPY, type AddAgentDialogProps, type AgentCurrent } from "./AddAgentDialog";
import { next, openQuestion, reviewLines } from "./progressionKit";
import { saveAgent } from "./tileEdits";

/* AG-05 Part 2: "What could it do without asking?" in the harness's own words. */

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Q = AGENT_DIALOG_COPY.questions;
const AGENT: AgentCurrent = {
  kind: "agent",
  name: "Letter drafter",
  setup: { harness: "claude-code", models: [{ model: "Haiku 5.5", role: "main" }], tools: [] },
  instructions: "Draft a letter",
  limits: [],
  output: "",
  trace: "",
  transcript: "",
  pattern: null,
  helpers: [],
};
function edit(over: Partial<AgentCurrent> = {}, inherited?: AddAgentDialogProps["inherited"]) {
  const onSave = vi.fn();
  render(<AddAgentDialog open onOpenChange={vi.fn()} nextNumber={2} inherited={inherited} current={{ ...AGENT, ...over }} edit={{ title: "Step 2", onSave } as unknown as AddAgentDialogProps["edit"]} />);
  return onSave;
}
const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const block = () => screen.getByTestId("agent-own-modes").textContent ?? "";
const chosen = () => (screen.getAllByRole("radio") as HTMLInputElement[]).filter((radio) => radio.checked).map((radio) => radio.value);

describe("a harness's own modes", () => {
  it("lists them by name with a line each, and says what its session used", () => {
    edit({}, { session: { number: 8, mode: "risky", harness: "claude-code" } });
    openQuestion(Q.approvals);
    expect(block()).toContain("Claude Code's own modes. Session 8 used acceptEdits.");
    expect(block()).toContain("Edits files without asking. Other actions follow your rules.");
    expect((screen.getAllByRole("radio") as HTMLInputElement[]).map((radio) => radio.value)).toEqual(["default", "acceptEdits", "plan", "auto", "dontAsk", "bypassPermissions"]);
    expect(chosen()).toEqual(["acceptEdits"]);
    expect(block()).not.toMatch(/risky/i);
  });

  it("says nothing of a session that ran in another harness, and chooses nothing for it", () => {
    edit({}, { session: { number: 8, mode: "risky", harness: "codex" } });
    openQuestion(Q.approvals);
    expect(block()).not.toContain("Session 8");
    expect(chosen()).toEqual([]);
  });

  it("stores the native name, with one of the four only where the docs say it is one", () => {
    const onSave = edit();
    openQuestion(Q.approvals);
    fireEvent.click(screen.getByRole("radio", { name: /^plan/ }));
    next();
    expect(reviewLines(Q.approvals)[0]).toContain("plan");
    save();
    expect(onSave.mock.calls[0][0].ownMode).toEqual({ harness: "claude-code", name: "plan" });
    expect(onSave.mock.calls[0][0].approval).toBeUndefined();
  });

  it("an old answer keeps its label, and saving something else leaves it alone", () => {
    const onSave = edit({ approval: "risky" });
    expect(reviewLines(Q.approvals)[0]).toContain("Recorded as: Asks before risky actions");
    openQuestion(Q.approvals);
    expect(block()).toContain("Recorded as: Asks before risky actions");
    expect(chosen()).toEqual([]);
    next();
    save();
    expect(onSave.mock.calls[0][0]).toMatchObject({ approval: "risky" });
    expect(onSave.mock.calls[0][0].ownMode).toBeUndefined();
  });

  it("a mode chosen in one harness is not said of another", () => {
    const onSave = edit({ setup: { ...AGENT.setup, harness: "codex" }, ownMode: { harness: "claude-code", name: "acceptEdits" }, approval: "risky" });
    expect(reviewLines(Q.approvals)[0]).toContain("Not recorded");
    save();
    expect(onSave.mock.calls[0]?.[0].ownMode).toBeUndefined();
  });

  it("a harness with no sourced modes is asked its own word for it, never the four (AG-09)", () => {
    edit({ setup: { ...AGENT.setup, harness: "n8n" } });
    openQuestion(Q.approvals);
    expect(screen.queryByTestId("agent-own-modes")).toBeNull();
    expect(screen.queryAllByRole("radio")).toEqual([]);
    expect(screen.getByRole("textbox", { name: AGENT_DIALOG_COPY.modeName })).toBeTruthy();
  });
});

describe("saving a mode", () => {
  const view = { id: "a1", kind: "agent", name: "Letter drafter", instructions: "Draft a letter", payload: { approval_mode: "risky" } } as unknown as Parameters<typeof saveAgent>[0];
  const written = (input: Partial<Parameters<typeof saveAgent>[1]>) => {
    const onExtras = vi.fn();
    const h = new Proxy({ onExtras }, { get: (own, key) => (own as Record<string | symbol, unknown>)[key] ?? vi.fn() }) as unknown as Parameters<typeof saveAgent>[2];
    saveAgent(view, { kind: "agent", name: "Letter drafter", model: "", harness: null, tools: [], instructions: "Draft a letter", ...input }, h);
    return onExtras.mock.calls.map((call) => call[1]).filter((patch) => "approval_mode" in patch);
  };
  it("writes both keys together, and nothing when the answer did not change", () => {
    expect(written({ approval: "risky" })).toEqual([]);
    expect(written({ approval: "risky", ownMode: { harness: "claude-code", name: "acceptEdits" } })).toEqual([{ approval_mode: "risky", reviewer_model: null, own_mode: { harness: "claude-code", name: "acceptEdits" } }]);
  });
  it("the cleaner keeps a named mode and drops half of one", () => {
    expect(cleanExtras("agent_config", approvalsPatch(null, null, { harness: "claude-code", name: "plan" }))).toMatchObject({ own_mode: { harness: "claude-code", name: "plan" } });
    expect(cleanExtras("agent_config", { own_mode: { name: "plan" } })).toEqual({ own_mode: null });
  });
});

/** The panel with only what an agent's Access reads. */
const DetailsPanel = Panel as unknown as ComponentType<Record<string, unknown>>;

describe("a model that reviewed the work is a check (Part 3)", () => {
  const tree = (payload: object) => [{ id: "a1", type: "agent_config", title: "Drafter", parent_id: null, position: 0, payload, children: [] }] as unknown as NodeTree[];
  it("the panel offers it, with the reviewer model, only for a reviewer mode", () => {
    const onAddReviewer = vi.fn();
    const panel = (payload: object) => {
      const view = { kind: "agent", id: "a1", number: "5", name: "Drafter", defaultName: "Agent 5", model: null, runs: null, inside: "", insideRows: [], instructions: "", parent: null, uses: [], options: [], goesInto: [], deploymentTree: tree(payload), payload };
      return <DetailsPanel phone={false} view={view} onAddReviewer={onAddReviewer} />;
    };
    const { rerender } = render(panel({ approval_mode: "reviewer", reviewer_model: "Haiku 5.5" }));
    fireEvent.click(screen.getByRole("button", { name: ACCESS_COPY.addReviewer }));
    expect(onAddReviewer).toHaveBeenCalledWith("a1", "Haiku 5.5");
    rerender(panel({ approval_mode: "risky" }));
    expect(screen.queryByRole("button", { name: ACCESS_COPY.addReviewer })).toBeNull();
    expect(screen.getByTestId("details-access").textContent).toContain("Network access not recorded");
  });

  it("the Check window opens on that agent with a model as the reviewer, and saves both", () => {
    const onAdd = vi.fn();
    render(<AddCheckDialog open onOpenChange={vi.fn()} onAdd={onAdd} testsChoices={[{ value: "a1", label: "Step 1 · Drafter" }]} testsFirst="a1" reviewedBy={{ model: "Haiku 5.5" }} />);
    fireEvent.change(screen.getByLabelText(CHECK_DIALOG_COPY.tested), { target: { value: "The letter" } });
    fireEvent.change(screen.getByLabelText(CHECK_DIALOG_COPY.passing), { target: { value: "No errors" } });
    next();
    expect(screen.getByTestId("check-reviewer-model").textContent).toContain("Haiku 5.5");
    next();
    fireEvent.change(screen.getByLabelText(CHECK_DIALOG_COPY.passed), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText(CHECK_DIALOG_COPY.total), { target: { value: "1" } });
    for (let i = 0; i < 6 && screen.queryByTestId("progression-next"); i += 1) next();
    save();
    expect(onAdd.mock.calls[0][0]).toMatchObject({ tests: "a1", reviewer: "model", extras: { reviewer_model: "Haiku 5.5" } });
    expect(cleanExtras("eval_run", { reviewer: "model", reviewer_model: "Haiku 5.5" })).toEqual({ reviewer: "model", reviewer_model: "Haiku 5.5" });
  });
});
