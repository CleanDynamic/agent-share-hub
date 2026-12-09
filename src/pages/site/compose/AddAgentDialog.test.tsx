import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddAgentDialog, AGENT_DIALOG_COPY, DEFAULT_AGENT_MODEL, type AddAgentDialogProps, type AgentCurrent } from "./AddAgentDialog";
import { withHarness } from "./AgentSetupFields";
import { next, openQuestion, questionTitle } from "./progressionKit";

let phone = false;
beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && /max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(over: Partial<AddAgentDialogProps> = {}) {
  const props: AddAgentDialogProps = { open: true, onOpenChange: vi.fn(), nextNumber: 4, teamsAvailable: true, onAdd: vi.fn(), ...over };
  render(<AddAgentDialog {...props} />);
  return props;
}

const Q = AGENT_DIALOG_COPY.questions;
const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const nextButton = () => screen.getByTestId("progression-next") as HTMLButtonElement;
const named = (value: string) => fireEvent.change(screen.getByLabelText("Name"), { target: { value } });
/** Next until the review. */
function toReview() {
  for (let i = 0; i < 10 && screen.queryByTestId("progression-next"); i += 1) next();
}
const added = (props: AddAgentDialogProps) => vi.mocked(props.onAdd!).mock.calls[0][0];

describe("Add › Agent, the Agent progression (SW-07 P2)", () => {
  it("asks its questions one a screen, the name first and required, with no run or runs in any title", () => {
    open();
    expect(questionTitle()).toBe(Q.name);
    expect(nextButton().disabled).toBe(true);
    named("Order checker");
    expect(nextButton().disabled).toBe(false);
    const titles = [questionTitle()];
    while (screen.queryByTestId("progression-next")) {
      next();
      if (!screen.queryByTestId("progression-review")) titles.push(questionTitle());
    }
    expect(titles).toEqual([Q.name, Q.starts, Q.finishes, Q.uses, Q.approvals, Q.produced]);
    expect(titles.join(" ")).not.toMatch(/\bruns?\b/i);
    expect(screen.getAllByTestId("review-row").length).toBeGreaterThanOrEqual(6);
  });

  it("keeps Single agent or Multi-agent team on the first screen, the team disabled while teams are not live", () => {
    open({ teamsAvailable: false });
    expect(screen.getByRole("radio", { name: new RegExp(AGENT_DIALOG_COPY.one) }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("radio", { name: new RegExp(AGENT_DIALOG_COPY.team) }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText("Not available yet")).toBeTruthy();
  });

  it("hands back today's payload for the answers both give: the name trimmed, the default model, no runs", () => {
    const props = open();
    named("  Order checker ");
    toReview();
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ kind: "agent", name: "Order checker", model: DEFAULT_AGENT_MODEL, harness: null, tools: [] });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("adds the purpose and the starts, finishes and at_once, and writes the nearest runs for a schedule", () => {
    const props = open();
    named("Menu writer");
    fireEvent.change(screen.getByLabelText(AGENT_DIALOG_COPY.purpose), { target: { value: " Writes the weekly menu " } });
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" }));
    fireEvent.change(screen.getByLabelText("Schedule"), { target: { value: "Mondays 07:00" } });
    next();
    fireEvent.click(screen.getByRole("radio", { name: "When a condition is met" }));
    fireEvent.change(screen.getByLabelText("The condition"), { target: { value: "the menu is approved" } });
    fireEvent.change(screen.getByLabelText("At most"), { target: { value: "3" } });
    next();
    expect(questionTitle()).toBe(Q.atOnce);
    fireEvent.click(screen.getByRole("radio", { name: "Several" }));
    fireEvent.change(screen.getByLabelText("How many"), { target: { value: "4" } });
    fireEvent.blur(screen.getByLabelText("How many"));
    toReview();
    save();
    expect(added(props)).toMatchObject({
      purpose: "Writes the weekly menu",
      runs: { how: "schedule", detail: "Mondays 07:00" },
      behaviour: { starts: [{ on: "schedule", detail: "Mondays 07:00" }], finishes: { how: "condition", detail: "the menu is approved", at_most: 3 }, atOnce: 4 },
    });
  });

  it("takes any number of starts, and asks How many at once only for a schedule, an event or a script", () => {
    const props = open();
    named("Helper");
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "When I asked" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "All the time, in the background" }));
    next();
    next();
    expect(questionTitle()).toBe(Q.uses);
    toReview();
    save();
    expect(added(props)).not.toHaveProperty("runs");
    expect(added(props).behaviour?.starts.map((entry) => entry.on)).toEqual(["asked", "background"]);
  });

  it("an event start writes the nearest runs as an event", () => {
    const props = open();
    named("Inbox triage");
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "When something happened" }));
    fireEvent.change(screen.getByLabelText("Triggering event"), { target: { value: " A new email arrives " } });
    toReview();
    save();
    expect(added(props).runs).toEqual({ how: "event", detail: "A new email arrives" });
  });

  it("refuses a trace link that is not https, in plain words, and adds nothing", () => {
    const props = open();
    named("Checker");
    toReview();
    openQuestion(Q.produced);
    fireEvent.change(screen.getByLabelText("Trace link"), { target: { value: "http://example.com/x" } });
    expect(screen.getByTestId("agent-refusal").textContent).toBe("A trace link starts with https://.");
    next();
    save();
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it("hands back limits, output and the sample transcript, and a team's pattern only for a team", () => {
    const props = open();
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(AGENT_DIALOG_COPY.team) }));
    expect((screen.getByLabelText("Name") as HTMLInputElement).placeholder).toBe("Team 4");
    named("Review team");
    toReview();
    openQuestion(Q.produced);
    fireEvent.change(screen.getAllByLabelText("Limits").find((node) => node.tagName === "TEXTAREA") as HTMLElement, { target: { value: "Never merges\n\n Stops after 20 steps " } });
    fireEvent.change(screen.getByLabelText("Output and destination"), { target: { value: " A pull request review " } });
    fireEvent.change(screen.getAllByLabelText("Sample transcript").find((node) => node.tagName === "TEXTAREA") as HTMLElement, { target: { value: "User: hi" } });
    fireEvent.click(within(screen.getByTestId("choice-grid")).getByRole("button", { name: "Writer and reviewer" }));
    next();
    save();
    expect(added(props)).toMatchObject({ kind: "team", limits: ["Never merges", "Stops after 20 steps"], output: "A pull request review", sample: "User: hi", pattern: "review" });
  });

  it("opens with Add as an agent's host and text", () => {
    const props = open({ seed: { harness: "hermes-agent", instructions: "Triage my inbox" } });
    expect((screen.getAllByLabelText("System instructions").find((node) => node.tagName === "TEXTAREA") as HTMLTextAreaElement).value).toBe("Triage my inbox");
    named("Inbox");
    toReview();
    save();
    expect(added(props)).toMatchObject({ harness: "hermes-agent", instructions: "Triage my inbox" });
  });

  it("keeps one row for a host that names tiers, and clears a model that is not one", () => {
    const { value, cleared } = withHarness({ harness: null, models: [{ model: "Opus 5.5", role: "main" }], tools: [] }, "v0");
    expect(value.models).toEqual([{ model: null, role: "main" }]);
    expect(cleared).toBe("Opus 5.5 not on v0. Cleared.");
  });

  it("is the step sheet on a phone, and draws nothing while closed", () => {
    phone = true;
    open();
    expect(screen.getByTestId("add-agent-dialog").getAttribute("data-motion")).toBe("sheet");
    cleanup();
    phone = false;
    open({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

const OLD: AgentCurrent = {
  kind: "agent",
  name: "Ticket router",
  setup: { harness: null, models: [{ model: "Opus 5.5", role: "main" }], tools: ["github"] },
  instructions: "Route tickets",
  limits: ["Never closes a ticket"],
  output: "A label on each ticket",
  trace: "",
  transcript: "",
  pattern: null,
  helpers: [],
  purpose: "",
  behaviour: { starts: [{ on: "event", detail: "A new ticket" }], finishes: { how: "once" }, atOnce: null },
  approval: null,
};

function edit(over: Partial<AddAgentDialogProps> = {}) {
  const onSave = vi.fn();
  open({ current: OLD, edit: { title: "Step 2", onSave } as unknown as AddAgentDialogProps["edit"], ...over });
  return onSave;
}

describe("an agent that is there, and what it follows (SW-07 P2, P3)", () => {
  it("an old agent opens on the review with every answer filled", () => {
    edit();
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent ?? "");
    expect(rows.join(" ")).toContain("Ticket router");
    expect(rows.join(" ")).toContain("When something happened");
    expect(rows.join(" ")).toContain("Once");
    expect(rows.join(" ")).toContain("A label on each ticket");
  });

  it("a team agent opens questions 2 to 4 on the team's answers, with Change", () => {
    const onSave = edit({ current: { ...OLD, behaviour: null }, inherited: { team: { label: "Team 3", behaviour: { starts: [{ on: "schedule", detail: "Hourly" }], finishes: { how: "once" }, atOnce: null } } } });
    // SW-07a P1: the review reads "From the team: …" for each answer it follows.
    expect(screen.getAllByText(/^From the team: /).length).toBeGreaterThan(0);
    openQuestion(Q.starts);
    expect(screen.getByTestId("agent-from-team").textContent).toContain("From Team 3");
    expect(screen.queryByRole("checkbox", { name: "On a schedule" })).toBeNull();
    next();
    save();
    expect(onSave.mock.calls[0][0].owned).toEqual({ starts: false, finishes: false, atOnce: false });
    cleanup();
    const changed = edit({ current: { ...OLD, behaviour: null }, inherited: { team: { label: "Team 3", behaviour: { starts: [{ on: "schedule", detail: "Hourly" }], finishes: { how: "once" }, atOnce: null } } } });
    openQuestion(Q.starts);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    expect((screen.getByRole("checkbox", { name: "On a schedule" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "When I asked" }));
    next();
    save();
    expect(changed.mock.calls[0][0].behaviour.starts.map((entry: { on: string }) => entry.on)).toEqual(["asked", "schedule"]);
  });

  it("SW-07a P1: changing only when it starts leaves its finish and how many at once following the team", () => {
    const team = { label: "Team 3", behaviour: { starts: [{ on: "schedule" as const, detail: "Hourly" }], finishes: { how: "goal" as const }, atOnce: 3 } };
    const onSave = edit({ current: { ...OLD, behaviour: null, owned: { starts: false, finishes: false, atOnce: false } }, inherited: { team } });
    openQuestion(Q.starts);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    fireEvent.click(screen.getByRole("checkbox", { name: "When I asked" }));
    next();
    // Its finish still follows the team, with its own Change.
    openQuestion(Q.finishes);
    expect(screen.getByTestId("agent-from-team").textContent).toContain("When a goal is reached");
    expect(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change })).toBeTruthy();
    next();
    openQuestion(Q.atOnce);
    expect(screen.getByTestId("agent-from-team").textContent).toContain("Several at the same time · 3");
    next();
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent ?? "");
    expect(rows.find((row) => row.includes(Q.starts))).toContain(AGENT_DIALOG_COPY.changedHere);
    expect(rows.find((row) => row.includes(Q.finishes))).toContain("From the team: When a goal is reached");
    expect(rows.find((row) => row.includes(Q.atOnce))).toContain("From the team: Several at the same time · 3");
    save();
    expect(onSave.mock.calls[0][0].owned).toEqual({ starts: true, finishes: false, atOnce: false });
    expect(onSave.mock.calls[0][0].behaviour.starts.map((entry: { on: string }) => entry.on)).toEqual(["asked", "schedule"]);
  });

  it("SW-07a P1: Use the team's answer puts back one answer and leaves the other two", () => {
    const team = { label: "Team 3", behaviour: { starts: [{ on: "schedule" as const, detail: "Hourly" }], finishes: { how: "goal" as const }, atOnce: 3 } };
    const own = { starts: [{ on: "event" as const, detail: "A new ticket" }], finishes: { how: "once" as const }, atOnce: 2 };
    const onSave = edit({ current: { ...OLD, behaviour: own, owned: { starts: true, finishes: true, atOnce: true } }, inherited: { team } });
    openQuestion(Q.finishes);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.useTeam }));
    expect(screen.getByTestId("agent-from-team").textContent).toContain("When a goal is reached");
    next();
    save();
    const saved = onSave.mock.calls[0][0];
    expect(saved.owned).toEqual({ starts: true, finishes: false, atOnce: true });
    expect(saved.behaviour).toEqual({ starts: [{ on: "event", detail: "A new ticket" }], finishes: { how: "goal" }, atOnce: 2 });
  });

  it("SW-07a answer 2: an agent with no session and no approvals reads Not recorded on the review", () => {
    edit();
    const row = screen.getAllByTestId("review-row").find((candidate) => candidate.textContent?.includes(Q.approvals));
    expect(row?.textContent).toContain("Not recorded");
  });

  it("approvals read From Session n until Change for this agent", () => {
    const onSave = edit({ inherited: { session: { number: 2, mode: "risky" } } });
    openQuestion(Q.approvals);
    expect(screen.getByTestId("agent-from-session").textContent).toMatch(/^From Session 2: /);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    expect(screen.getByRole("radiogroup", { name: AGENT_DIALOG_COPY.approvals })).toBeTruthy();
    next();
    save();
    expect(onSave.mock.calls[0][0].approval).toBe("risky");
  });
});
