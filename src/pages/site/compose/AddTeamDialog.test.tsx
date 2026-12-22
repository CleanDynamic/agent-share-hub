// SW-08 P1: the Team progression.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECORDING_COPY } from "./AgentPathFields";
import { AGENT_PATHS } from "./progressionModel";
import { AGENT_DIALOG_COPY } from "./AddAgentDialog";
import { AddAgentOrTeamDialog, AddTeamDialog, TEAM_DIALOG_COPY, type AddTeamDialogProps } from "./AddTeamDialog";
import { next, openQuestion, questionTitle } from "./progressionKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Q = TEAM_DIALOG_COPY.questions;
const nextButton = () => screen.getByTestId("progression-next") as HTMLButtonElement;
function toReview() {
  for (let i = 0; i < 10 && screen.queryByTestId("progression-next"); i += 1) next();
}

/** From the team's first question: the Agent progression, named, to its review and Save; back on the team's first question. */
function addAgent(name: string) {
  fireEvent.click(screen.getByRole("button", { name: TEAM_DIALOG_COPY.addAgent }));
  expect(questionTitle()).toBe(AGENT_DIALOG_COPY.questions.name);
  // Added from a team: never asked what is being recorded.
  expect(screen.queryByTestId("agent-recording")).toBeNull();
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
  toReview();
  fireEvent.click(screen.getByTestId("progression-save"));
  expect(questionTitle()).toBe(Q.agents);
}

function open(over: Partial<AddTeamDialogProps> = {}) {
  const props: AddTeamDialogProps = { open: true, onOpenChange: vi.fn(), nextNumber: 3, onAdd: vi.fn(), ...over };
  render(<AddTeamDialog {...props} />);
  return props;
}

describe("Add › Agent › Multi-agent team: the Team progression (SW-08 P1)", () => {
  it("asks its five questions in order, the agents first and two or more required", () => {
    open();
    expect(questionTitle()).toBe(Q.agents);
    expect(nextButton().disabled).toBe(true);
    addAgent("Planner");
    expect(within(screen.getByTestId("team-agents")).getByText("3.1 · Planner")).toBeTruthy();
    expect(nextButton().disabled).toBe(true);
    expect(screen.getByText(TEAM_DIALOG_COPY.twoOrMore)).toBeTruthy();
    addAgent("Writer");
    expect(within(screen.getByTestId("team-agents")).getByText("3.2 · Writer")).toBeTruthy();
    expect(nextButton().disabled).toBe(false);
    const titles = [questionTitle()];
    while (screen.queryByTestId("progression-next")) {
      next();
      if (!screen.queryByTestId("progression-review")) titles.push(questionTitle());
    }
    expect(titles).toEqual([Q.agents, Q.together, Q.where, Q.when, Q.finish]);
  });

  it("writes every agent, the lead first, and the team's answers with the new key on_finish", () => {
    const props = open();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Newsletter" } });
    addAgent("Planner");
    addAgent("Writer");
    next();
    // Each pattern says what it means, one line under it.
    expect(screen.getByText("The lead hands work to the others and collects it")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /Lead with delegates/ }));
    next();
    expect(screen.queryByRole("radiogroup", { name: TEAM_DIALOG_COPY.merge })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Each agent in its own git worktree/ }));
    fireEvent.click(screen.getByRole("radio", { name: /In batches/ }));
    next();
    expect(within(screen.getByTestId("team-starts")).getByRole("group", { name: AGENT_DIALOG_COPY.starts })).toBeTruthy();
    expect(screen.getByTestId("team-finishes")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" }));
    fireEvent.change(screen.getByLabelText(AGENT_DIALOG_COPY.schedule), { target: { value: "Fridays 09:00" } });
    fireEvent.click(screen.getByRole("radio", { name: /^Once/ }));
    next();
    fireEvent.click(screen.getByRole("radio", { name: /The lead merges the work/ }));
    fireEvent.change(screen.getByLabelText(TEAM_DIALOG_COPY.onFinishLine), { target: { value: " One pull request " } });
    toReview();
    fireEvent.click(screen.getByTestId("progression-save"));
    const input = vi.mocked(props.onAdd!).mock.calls[0][0];
    expect(input.name).toBe("Newsletter");
    expect(input.agents.map((agent) => [agent.kind, agent.name])).toEqual([
      ["agent", "Planner"],
      ["agent", "Writer"],
    ]);
    // An agent added from the team follows the team's answers: it says nothing of its own.
    expect(input.agents.every((agent) => !agent.behaviour || (agent.behaviour.starts.length === 0 && !agent.behaviour.finishes && agent.behaviour.atOnce === null))).toBe(true);
    expect(input.pattern).toBe("lead");
    expect(input.workspace).toEqual({ kind: "git_worktrees", merge: "batched" });
    expect(input.behaviour).toEqual({ starts: [{ on: "schedule", detail: "Fridays 09:00" }], finishes: { how: "once" }, atOnce: null });
    expect(input.onFinish).toEqual({ how: "lead_merges", detail: "One pull request" });
  });

  it("AG-02: A team opens this one, on any build; Back goes to what is being recorded, and is gone once something is answered", () => {
    render(<AddAgentOrTeamDialog open onOpenChange={vi.fn()} nextNumber={3} onAdd={vi.fn()} onAddTeam={vi.fn()} />);
    expect(questionTitle()).toBe(RECORDING_COPY.title);
    fireEvent.click(screen.getByRole("radio", { name: /^A team/ }));
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(questionTitle()).toBe(Q.agents);
    fireEvent.click(screen.getByTestId("progression-back"));
    expect(questionTitle()).toBe(RECORDING_COPY.title);
    fireEvent.click(screen.getByRole("radio", { name: /^A team/ }));
    fireEvent.click(screen.getByTestId("progression-primary"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Newsletter" } });
    expect(screen.queryByTestId("progression-back")).toBeNull();
  });

  it("AG-02: the count beside A team is this progression's own questions", () => {
    expect(AGENT_PATHS.team).toEqual(Object.keys(Q));
  });
});

describe("a team's own window: the Team progression on review (SW-08 P1)", () => {
  const current = { name: "Newsletter", purpose: "", instructions: "Plain English", pattern: "lead" as const, workspace: { kind: "shared_folder" as const }, behaviour: null, onFinish: null };
  const agents = [
    { id: "a1", label: "3.1 · Planner" },
    { id: "a2", label: "3.2 · Writer" },
  ];
  const edit = (onSave = vi.fn()) => {
    render(<AddTeamDialog open onOpenChange={vi.fn()} nextNumber={3} current={current} agents={agents} edit={{ title: "Team 3", onSave }} />);
    return onSave;
  };

  it("opens on the review with today's answers, an old team's missing on_finish reading as nothing said", () => {
    edit();
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const text = screen.getAllByTestId("review-row").map((row) => row.textContent).join(" | ");
    expect(text).toMatch(/3\.1 · Planner, 3\.2 · Writer/);
    expect(text).toMatch(/Lead with delegates/);
    expect(text).toMatch(/One shared folder/);
  });

  it("saves only on_finish when that is all that changed, and an agent taken out", () => {
    const onSave = edit();
    openQuestion(Q.finish);
    fireEvent.click(screen.getByRole("radio", { name: /The builder chooses/ }));
    next();
    openQuestion(Q.agents);
    fireEvent.click(screen.getByRole("button", { name: "Remove 3.2 · Writer" }));
    expect(screen.getByText(TEAM_DIALOG_COPY.twoOrMore)).toBeTruthy();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const input = onSave.mock.calls[0][0];
    expect(input.onFinish).toEqual({ how: "builder" });
    expect(input.removed).toEqual(["a2"]);
    expect(input.agents).toEqual([]);
    expect(input.pattern).toBe("lead");
  });
});
