// SW-08 P1: the Team progression.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECORDING_COPY } from "./AgentPathFields";
import { AGENT_PATHS } from "./progressionModel";
import { AGENT_DIALOG_COPY } from "./AddAgentDialog";
import { AddAgentOrTeamDialog, AddTeamDialog, TEAM_DIALOG_COPY, type AddTeamDialogProps } from "./AddTeamDialog";
import { teamWorkOf } from "@/lib/build/teamLinks";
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
  it("asks its five questions in order, the agents first, one enough to go on and a note where it is the only one (AG-08)", () => {
    open();
    expect(questionTitle()).toBe(Q.agents);
    expect(nextButton().disabled).toBe(true);
    addAgent("Planner");
    expect(within(screen.getByTestId("team-agents")).getByText("3.1 · Planner")).toBeTruthy();
    expect(nextButton().disabled).toBe(false);
    expect(screen.getByText(TEAM_DIALOG_COPY.onlyOne)).toBeTruthy();
    addAgent("Writer");
    expect(within(screen.getByTestId("team-agents")).getByText("3.2 · Writer")).toBeTruthy();
    expect(screen.queryByTestId("team-only-one")).toBeNull();
    expect(nextButton().disabled).toBe(false);
    const titles = [questionTitle()];
    while (screen.queryByTestId("progression-next")) {
      next();
      if (!screen.queryByTestId("progression-review")) titles.push(questionTitle());
    }
    expect(titles).toEqual([Q.agents, Q.together, Q.where, Q.when, Q.finish]);
  });

  it("writes every agent, the sentences between them and the output (AG-08)", () => {
    const props = open();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Newsletter" } });
    addAgent("Planner");
    addAgent("Writer");
    next();
    fireEvent.click(screen.getByRole("button", { name: "A coordinator assigns the work" }));
    expect(screen.getAllByTestId("sentence").map((row) => row.querySelector("p")?.textContent)).toEqual(["Planner sends a task to Writer.", "Writer sends the result back to Planner."]);
    next();
    fireEvent.click(screen.getByRole("radio", { name: /Each agent in its own git worktree/ }));
    next();
    expect(within(screen.getByTestId("team-starts")).getByRole("group", { name: AGENT_DIALOG_COPY.starts })).toBeTruthy();
    expect(screen.getByTestId("team-finishes")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" }));
    fireEvent.change(screen.getByLabelText(AGENT_DIALOG_COPY.schedule), { target: { value: "Fridays 09:00" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "It returns its output" }));
    next();
    // Merging branches is a detail of combining by code.
    expect(screen.queryByRole("radiogroup", { name: TEAM_DIALOG_COPY.merge })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Combined by code" }));
    fireEvent.click(screen.getByRole("radio", { name: /In batches/ }));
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
    expect(input.behaviour).toEqual({ starts: [{ on: "schedule", detail: "Fridays 09:00" }], finishes: { ends: ["returns"] }, atOnce: null });
    const [planner, writer] = input.agents.map((agent) => agent.key!);
    expect(input.work).toEqual({
      links: [
        { kind: "sends", from: { agent: planner }, what: "a task", to: { agent: writer } },
        { kind: "returns", from: { agent: writer }, what: "the result", to: { agent: planner } },
      ],
      decides: null,
      lead: null,
      output: { how: "code", detail: "One pull request" },
    });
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
  const current = { name: "Newsletter", purpose: "", instructions: "Plain English", pattern: "lead" as const, workspace: { kind: "shared_folder" as const }, behaviour: null, work: teamWorkOf({ pattern: "lead" }, ["a1", "a2"]) };
  const agents = [
    { id: "a1", label: "3.1 · Planner" },
    { id: "a2", label: "3.2 · Writer" },
  ];
  const edit = (onSave = vi.fn()) => {
    render(<AddTeamDialog open onOpenChange={vi.fn()} nextNumber={3} current={current} agents={agents} edit={{ title: "Team 3", onSave }} />);
    return onSave;
  };

  it("opens on the review with today's answers, an old team's pattern read as its sentences", () => {
    edit();
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const text = screen.getAllByTestId("review-row").map((row) => row.textContent).join(" | ");
    expect(text).toMatch(/3\.1 · Planner, 3\.2 · Writer/);
    expect(text).toContain("A coordinator assigns the work · 3 sentences");
    expect(text).toMatch(/One shared folder/);
  });

  it("saves the output that changed, and an agent taken out, whose place in the sentences waits for someone", () => {
    const onSave = edit();
    openQuestion(Q.finish);
    fireEvent.click(screen.getByRole("radio", { name: "A person chose" }));
    next();
    openQuestion(Q.agents);
    fireEvent.click(screen.getByRole("button", { name: "Remove 3.2 · Writer" }));
    expect(screen.getByText(TEAM_DIALOG_COPY.onlyOne)).toBeTruthy();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const input = onSave.mock.calls[0][0];
    expect(input.work).toEqual({ links: [{ kind: "sends", from: { agent: "a1" }, what: "a task" }, { kind: "returns", what: "the result", to: { agent: "a1" } }], decides: null, lead: "a1", output: { how: "person" } });
    expect(input.removed).toEqual(["a2"]);
    expect(input.agents).toEqual([]);
    expect(input.pattern).toBe("lead");
  });
});
