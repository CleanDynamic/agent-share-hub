// AG-02: "What are you recording?" picks the questions: each path asks its own and no other, the count beside it is their number, and
// each is saved where it belongs: a new agent, an agent that is there, or a subagent inside a step.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AGENT_DIALOG_COPY, AddAgentDialog, DEFAULT_AGENT_MODEL, type AddAgentDialogProps, type AgentCurrent } from "./AddAgentDialog";
import { RECORDING_COPY, type AgentPathsData } from "./AgentPathFields";
import { next, openQuestion, questionTitle, reviewLines } from "./progressionKit";
import { AGENT_PATHS, pathCount, type AgentPath } from "./progressionModel";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const DRAFTER: AgentCurrent = {
  kind: "agent",
  name: "Letter drafter",
  setup: { harness: "claude-code", models: [{ model: "Haiku 5.5", role: "main" }], tools: ["github"] },
  instructions: "Draft a letter",
  limits: [],
  output: "",
  trace: "",
  transcript: "",
  pattern: null,
  helpers: [],
  purpose: "Drafts letters",
  behaviour: { starts: [{ on: "event", detail: "A calculation is saved" }], finishes: { ends: ["returns"] }, atOnce: null },
  approval: null,
  channels: ["c1"],
};

const data = (over: Partial<AgentPathsData> = {}): AgentPathsData => ({
  agents: [{ id: "a1", label: "2 · Letter drafter", current: () => DRAFTER }],
  steps: [
    { id: "p1", label: "1 · Plan it", holds: true, tool: "claude-code" },
    { id: "f1", label: "3 · plan.md", holds: false, tool: null },
  ],
  sessions: [{ key: "s9", label: "Session 9" }],
  onChangeAgent: vi.fn(),
  onAddInside: vi.fn(),
  ...over,
});

function open(over: Partial<AddAgentDialogProps> = {}) {
  const props = { open: true, onOpenChange: vi.fn(), nextNumber: 4, onAdd: vi.fn(), onTeam: vi.fn(), paths: data(), ...over };
  render(<AddAgentDialog {...props} />);
  return props;
}

const row = (path: AgentPath) => screen.getByRole("radio", { name: new RegExp(`^${RECORDING_COPY.paths[path].label}`) }) as HTMLInputElement;
const choose = (path: AgentPath) => {
  fireEvent.click(row(path));
  next();
};
const radio = (name: string | RegExp) => fireEvent.click(screen.getByRole("radio", { name }));
const named = (value: string) => fireEvent.change(screen.getByLabelText("Name"), { target: { value } });
const pick = (field: string, option: string) => {
  fireEvent.keyDown(screen.getByRole("button", { name: field }), { key: "Enter" });
  fireEvent.click(screen.getByRole("menuitemradio", { name: option }));
};
const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const nextButton = () => screen.getByTestId("progression-next") as HTMLButtonElement;

/** Answer what a path must have, and collect the titles and eyebrows from its first question to the review. */
function walk(answer: Record<string, () => void>) {
  const titles: string[] = [];
  const eyebrows: string[] = [];
  while (!screen.queryByTestId("progression-review")) {
    titles.push(questionTitle());
    eyebrows.push(screen.getByTestId("progression-eyebrow").textContent ?? "");
    answer[questionTitle()]?.();
    next();
  }
  return { titles, eyebrows };
}

const Q = AGENT_DIALOG_COPY.questions;
const R = RECORDING_COPY.questions;
const ASKS: Record<Exclude<AgentPath, "team">, string[]> = {
  used: [R.work, R.where, Q.approvals, Q.produced],
  made: [Q.name, R.instructions, R.where, R.tools, Q.approvals],
  change: [R.which, R.changed],
  ownRun: [R.whichOrNew, R.ownStarts, Q.finishes, Q.memory, Q.produced],
  inside: [R.step, R.asked],
};
const ANSWERS = {
  [R.work]: () => named("Order checker"),
  [Q.name]: () => named("Order checker"),
  [R.which]: () => radio("2 · Letter drafter"),
  [R.changed]: () => {
    fireEvent.click(screen.getByRole("checkbox", { name: RECORDING_COPY.changes.instructions }));
    fireEvent.change(screen.getByRole("textbox", { name: AGENT_DIALOG_COPY.instructions }), { target: { value: "Draft one page" } });
  },
  [R.whichOrNew]: () => {
    radio(RECORDING_COPY.newAgent);
    named("Night watch");
  },
  [R.step]: () => pick(RECORDING_COPY.stepField, "1 · Plan it"),
};

describe("What are you recording? (AG-02 Part 1)", () => {
  it("lists six answers with a line and the number of questions that follow, none chosen, and waits for one", () => {
    open();
    expect(questionTitle()).toBe(RECORDING_COPY.title);
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add an agent");
    expect(screen.getAllByTestId("choice-row").map((entry) => entry.textContent)).toEqual(
      (Object.keys(AGENT_PATHS) as AgentPath[]).map((path) => `${RECORDING_COPY.paths[path].label}${RECORDING_COPY.paths[path].line}${path === "ownRun" ? "5 or 6" : AGENT_PATHS[path].length} questions`),
    );
    expect(screen.getAllByRole("radio").some((entry) => (entry as HTMLInputElement).checked)).toBe(false);
    expect(nextButton().disabled).toBe(true);
    expect(nextButton().textContent).toBe("Next");
    expect(screen.queryByTestId("progression-skip")).toBeNull();
    expect(screen.queryByText("Not available yet")).toBeNull();
    // AG-03: its own file, under the six.
    expect(screen.getByRole("button", { name: RECORDING_COPY.paste })).toBeTruthy();
  });

  it.each(Object.keys(ASKS) as (keyof typeof ASKS)[])("%s asks exactly its questions, as many as its row says", (path) => {
    open();
    choose(path);
    const { titles, eyebrows } = walk(ANSWERS);
    expect(titles).toEqual(ASKS[path]);
    expect(titles).toHaveLength(pathCount(path)[0]);
    expect(eyebrows).toEqual(titles.map((_, at) => `Add an agent · Question ${at + 1} of ${pathCount(path)[0]}`));
    // AG-04: each question it asked has a line in the four groups, and none of another question's.
    expect([...new Set(screen.getAllByTestId("review-row").map((entry) => entry.getAttribute("data-question")))].sort()).toEqual([...titles].sort());
    // What it did not ask is under More detail, and none of it was asked.
    expect(screen.getAllByTestId("aside-row").length).toBeGreaterThan(0);
    for (const title of titles) expect(reviewLines(title, "aside-row")).toEqual([]);
  });

  it("A team opens the Team progression", () => {
    const props = open();
    choose("team");
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(props.onTeam).toHaveBeenCalledTimes(1);
  });

  it("a build with no agents and no steps says so on the two that need them", () => {
    open({ paths: data({ agents: [], steps: [] }) });
    expect(row("change").disabled).toBe(true);
    expect(row("inside").disabled).toBe(true);
    expect(screen.getByText(RECORDING_COPY.noAgents)).toBeTruthy();
    expect(screen.getByText(RECORDING_COPY.noSteps)).toBeTruthy();
    expect(row("ownRun").disabled).toBe(false);
  });

  it("a team is there but switched off while the site has none", () => {
    open({ teamsAvailable: false });
    expect(row("team").disabled).toBe(true);
    expect(screen.getByText(RECORDING_COPY.noTeams)).toBeTruthy();
    expect(screen.getAllByTestId("choice-row")).toHaveLength(6);
  });

  it("Add as an agent starts on one I made, with its instructions", () => {
    const props = open({ seed: { harness: "hermes-agent", instructions: "Triage my inbox" } });
    expect(row("made").checked).toBe(true);
    next();
    walk(ANSWERS);
    save();
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ harness: "hermes-agent", instructions: "Triage my inbox" }));
  });
});

describe("where each path is saved", () => {
  it("one I used: a new agent, what it did as its line", () => {
    const props = open();
    choose("used");
    fireEvent.change(screen.getByLabelText(RECORDING_COPY.didWhat), { target: { value: "Checked every order" } });
    walk(ANSWERS);
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ kind: "agent", name: "Order checker", model: DEFAULT_AGENT_MODEL, harness: null, tools: [], purpose: "Checked every order", from: { name: { from: "you" }, purpose: { from: "you" }, model: { from: "you" } } });
  });

  it("a field its path did not ask is reached from the review, and goes back there", () => {
    const props = open();
    choose("used");
    walk(ANSWERS);
    openQuestion(R.instructions);
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add an agent");
    fireEvent.change(screen.getByRole("textbox", { name: AGENT_DIALOG_COPY.instructions }), { target: { value: "Check each one" } });
    next();
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    save();
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ instructions: "Check each one" }));
  });

  it("a change: the agent that is there, its other answers as they were, and the step that changed it", () => {
    const props = open();
    choose("change");
    walk(ANSWERS);
    expect(screen.getAllByTestId("review-row").map((entry) => entry.textContent)[1]).toContain(RECORDING_COPY.changes.instructions);
    openQuestion(R.changedIn);
    pick(RECORDING_COPY.changedInField, "3 · plan.md");
    next();
    save();
    expect(props.onAdd).not.toHaveBeenCalled();
    const [id, input, step] = vi.mocked(props.paths.onChangeAgent).mock.calls[0];
    expect([id, step]).toEqual(["a1", "f1"]);
    expect(input).toMatchObject({ name: "Letter drafter", purpose: "Drafts letters", instructions: "Draft one page", harness: "claude-code", model: "Haiku 5.5", tools: ["github"], channels: ["c1"], behaviour: DRAFTER.behaviour });
    expect(input).not.toHaveProperty("runs");
  });

  it("What changed? waits for a change, and an answer put back is not one", () => {
    open();
    choose("change");
    radio("2 · Letter drafter");
    next();
    expect(nextButton().disabled).toBe(true);
    ANSWERS[R.changed]();
    expect(nextButton().disabled).toBe(false);
    fireEvent.change(screen.getByRole("textbox", { name: AGENT_DIALOG_COPY.instructions }), { target: { value: "Draft a letter" } });
    expect(nextButton().disabled).toBe(true);
  });

  it("a run on its own: a new agent keeps no model, since none was asked", () => {
    const props = open();
    choose("ownRun");
    walk({ ...ANSWERS, [R.ownStarts]: () => fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" })) });
    save();
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: "Night watch", model: "", runs: { how: "schedule" }, behaviour: expect.objectContaining({ starts: [{ on: "schedule" }] }) }));
  });

  describe("a run on its own of an agent that is there", () => {
    const run = (props: ReturnType<typeof open>) => {
      expect(props.onAdd).not.toHaveBeenCalled();
      const [id, input, changedIn, said] = vi.mocked(props.paths.onChangeAgent).mock.calls[0];
      return { id, behaviour: input.behaviour, changedIn, ...said };
    };
    const onSchedule = () => {
      fireEvent.click(screen.getByRole("checkbox", { name: "When something happened" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" }));
    };

    it("that ran as the agent says changes nothing, and is not asked about", () => {
      const props = open();
      choose("ownRun");
      expect(walk({ [R.whichOrNew]: () => radio("2 · Letter drafter") }).titles).not.toContain(R.whose);
      save();
      expect(run(props)).toEqual({ id: "a1", behaviour: DRAFTER.behaviour, changedIn: null, filled: [], words: null });
    });

    it("fills in an agent that did not say, and is not asked about", () => {
      const props = open({ paths: data({ agents: [{ id: "a1", label: "2 · Letter drafter", current: () => ({ ...DRAFTER, behaviour: null }) }] }) });
      choose("ownRun");
      expect(walk({ [R.whichOrNew]: () => radio("2 · Letter drafter"), [R.ownStarts]: () => fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" })) }).titles).not.toContain(R.whose);
      save();
      expect(run(props)).toMatchObject({ behaviour: { starts: [{ on: "schedule" }], finishes: null }, filled: ["starts"], words: null });
    });

    it.each([
      ["The agent changed", { starts: [{ on: "schedule" }], finishes: { ends: ["returns"] } }, null],
      ["Just this run", DRAFTER.behaviour, "Started this time: On a schedule"],
    ])("that differs asks whose it was: %s", (answer, behaviour, words) => {
      const props = open();
      choose("ownRun");
      expect(walk({ [R.whichOrNew]: () => radio("2 · Letter drafter"), [R.ownStarts]: onSchedule, [R.whose]: () => radio(new RegExp(`^${answer}`)) }).titles).toContain(R.whose);
      save();
      expect(run(props)).toMatchObject({ behaviour, filled: [], words });
    });
  });

  it("work inside a step: a subagent under it, offered only steps that can hold one", () => {
    const props = open();
    choose("inside");
    fireEvent.keyDown(screen.getByRole("button", { name: RECORDING_COPY.stepField }), { key: "Enter" });
    expect(screen.getAllByRole("menuitemradio").map((entry) => entry.textContent)).toEqual(["1 · Plan it"]);
    fireEvent.click(screen.getByRole("menuitemradio"));
    walk({
      [R.asked]: () => {
        fireEvent.change(screen.getByLabelText("What it was asked"), { target: { value: "Check the thresholds" } });
        fireEvent.change(screen.getByLabelText("What it returned"), { target: { value: "Two were stale" } });
      },
    });
    openQuestion(R.insideMore);
    named("Threshold checker");
    next();
    save();
    expect(props.paths.onAddInside).toHaveBeenCalledWith("p1", { title: "Threshold checker", model: null, sent: "Check the thresholds", returned: "Two were stale" });
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it("none of an agent that was picked is carried into a new one", () => {
    const props = open();
    choose("change");
    radio("2 · Letter drafter");
    fireEvent.click(screen.getByTestId("progression-back"));
    choose("made");
    walk(ANSWERS);
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ kind: "agent", name: "Order checker", model: DEFAULT_AGENT_MODEL, harness: null, tools: [], from: { name: { from: "you" }, model: { from: "you" } } });
  });
});

describe("an agent that is there (AG-02 Part 3)", () => {
  it("opens on its review with its fields as they are, never on What are you recording?", () => {
    const onSave = vi.fn();
    open({ current: DRAFTER, edit: { title: "Letter drafter", onSave } as unknown as AddAgentDialogProps["edit"] });
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).queryByText(RECORDING_COPY.title)).toBeNull();
    save();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Letter drafter", instructions: "Draft a letter", model: "Haiku 5.5" }));
  });

  it("one kept without a model can still be saved", () => {
    const onSave = vi.fn();
    open({ current: { ...DRAFTER, setup: { harness: null, models: [{ model: null, role: "main" }], tools: [] } }, edit: { title: "Night watch", onSave } as unknown as AddAgentDialogProps["edit"] });
    save();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ model: "" }));
  });
});
