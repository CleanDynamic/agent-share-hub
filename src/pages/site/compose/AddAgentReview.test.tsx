// AG-04: the review in four groups, with where each answer came from; the answers that are no value; and what is stored.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ANSWER_COPY } from "@/lib/agents/answerSource";
import { setupOf } from "@/lib/build/agentVersions";

import { AGENT_DIALOG_COPY, AddAgentDialog, type AddAgentDialogProps, type AddAgentInput, type AgentCurrent } from "./AddAgentDialog";
import { AddTeamDialog, TEAM_DIALOG_COPY, type AddTeamInput, type TeamCurrent } from "./AddTeamDialog";
import { PASTE_FILE_COPY } from "./AgentFileField";
import { RECORDING_COPY } from "./AgentPathFields";
import { saveAgent, saveTeam, setupBefore, teamCurrent } from "./tileEdits";
import { teamWorkOf } from "@/lib/build/teamLinks";
import { next, openQuestion, questionTitle, reviewLines } from "./progressionKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const Q = AGENT_DIALOG_COPY.questions;
const R = RECORDING_COPY.questions;
const FILE = "---\nname: estate-letter-drafter\ndescription: Drafts the client letter\nmodel: haiku\ntools: Read, Write\n---\nWhen a calculation is saved, draft a one-page letter.";
const SESSION = { number: 8, mode: "risky" as const, harness: "claude-code", model: "Opus 5.5" };

const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const toReview = () => {
  for (let at = 0; at < 12 && !screen.queryByTestId("progression-review"); at++) next();
};
const groups = () => screen.getAllByTestId("review-group").map((group) => group.getAttribute("aria-label"));
const linesIn = (label: string) => within(screen.getByRole("group", { name: label })).queryAllByTestId(/^(review|aside)-row$/).map((row) => row.textContent);
const say = (state: keyof typeof ANSWER_COPY.state, at = 0) => {
  const field = () => screen.getAllByTestId("answer-state")[at];
  if (!within(field()).queryByRole("checkbox", { name: ANSWER_COPY.state[state] })) fireEvent.click(within(field()).getByRole("button", { name: ANSWER_COPY.others }));
  fireEvent.click(within(field()).getByRole("checkbox", { name: ANSWER_COPY.state[state] }));
};

function paste(over: Partial<AddAgentDialogProps> = {}) {
  const props = { open: true, onOpenChange: vi.fn(), nextNumber: 4, onAdd: vi.fn(), onTeam: vi.fn(), inherited: { session: SESSION }, ...over };
  render(<AddAgentDialog {...props} />);
  fireEvent.click(screen.getByRole("button", { name: RECORDING_COPY.paste }));
  fireEvent.change(screen.getByRole("textbox", { name: PASTE_FILE_COPY.box }), { target: { value: FILE } });
  fireEvent.click(screen.getByTestId("progression-primary"));
  return props;
}
const added = (props: { onAdd?: unknown }) => vi.mocked(props.onAdd as (input: AddAgentInput) => void).mock.calls[0][0];

const THERE: AgentCurrent = {
  kind: "agent",
  name: "Letter drafter",
  setup: { harness: "claude-code", models: [{ model: "Haiku 5.5", role: "main" }], tools: ["gmail"] },
  instructions: "Draft a letter",
  limits: [],
  output: "",
  trace: "",
  transcript: "",
  pattern: null,
  helpers: [],
  purpose: "",
  behaviour: { starts: [{ on: "asked" }], finishes: { ends: ["returns"] }, atOnce: null },
  approval: "every",
  from: { name: { from: "file" }, instructions: { from: "file" }, model: { from: "you" } },
};
function edit(current: AgentCurrent = THERE) {
  const onSave = vi.fn();
  render(<AddAgentDialog open onOpenChange={vi.fn()} nextNumber={2} current={current} edit={{ title: "Step 2", onSave } as unknown as AddAgentDialogProps["edit"]} />);
  return onSave;
}

describe("the review in four groups (AG-04 Part 3)", () => {
  it("lists Setup, Work, Access and Output in that order, then More detail, each answer with its source", () => {
    paste();
    toReview();
    expect(groups()).toEqual(["Setup", "Work", "Access", "Output", "More detail"]);
    expect(linesIn("Setup")).toEqual(["SourceClaude Code agent file (.claude/agents)From the file", "NameEstate letter drafterFrom the file", "Instructions9 wordsFrom the file", "HarnessClaude CodeSession 8", "ModelHaiku 5.5From the file"]);
    expect(linesIn("Work")).toContain("ToolsRead, WriteFrom the file");
    expect(linesIn("Access")).toEqual([expect.stringMatching(/^Without asking.+Session 8$/)]);
    expect(linesIn("Output")).toEqual(["MadeNot recordedAnswer"]);
  });

  it("Answer opens its question, and the answer then reads You said", () => {
    paste();
    toReview();
    fireEvent.click(screen.getByRole("button", { name: `Answer: ${Q.produced}` }));
    expect(questionTitle()).toBe(Q.produced);
    fireEvent.change(screen.getByLabelText(AGENT_DIALOG_COPY.output), { target: { value: "One letter" } });
    next();
    expect(reviewLines(Q.produced)[0]).toBe("MadeOne letterYou said");
    // An answer opens its own question too.
    openQuestion(R.tools);
    expect(questionTitle()).toBe(R.tools);
  });

  it("a question its path did not ask is under More detail, with its own Answer", () => {
    paste();
    toReview();
    expect(reviewLines(Q.finishes)).toEqual([]);
    expect(reviewLines(Q.finishes, "aside-row")).toEqual(["Ends each runNot recordedAnswer"]);
    openQuestion(Q.finishes);
    expect(questionTitle()).toBe(Q.finishes);
  });
});

describe("where each answer came from (AG-04 Part 1)", () => {
  it("every stored answer has a from: the file's, the session's, and the builder's own", () => {
    const props = paste();
    fireEvent.click(screen.getByRole("checkbox", { name: "When something happened" }));
    toReview();
    save();
    expect(added(props).from).toEqual({
      name: { from: "file" },
      purpose: { from: "file" },
      instructions: { from: "file" },
      harness: { from: "session", session: 8 },
      model: { from: "file" },
      tools: { from: "file" },
      starts: { from: "you" },
    });
  });

  it("one the builder changes becomes theirs, and one put back as it was does not", () => {
    const props = paste();
    toReview();
    openQuestion(R.instructions);
    fireEvent.change(screen.getByRole("textbox", { name: AGENT_DIALOG_COPY.instructions }), { target: { value: "Draft two pages" } });
    next();
    openQuestion(Q.name);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Other" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Estate letter drafter" } });
    next();
    save();
    expect(added(props).from).toMatchObject({ name: { from: "file" }, instructions: { from: "you" } });
  });

  it("an agent that is there keeps what it said, and says nothing for an answer from before", () => {
    const onSave = edit();
    expect(reviewLines(Q.uses)).toEqual(expect.arrayContaining(["HarnessClaude Code", "ModelHaiku 5.5You said"]));
    save();
    expect(onSave.mock.calls[0][0].from).toEqual(THERE.from);
  });
});

describe("the answers that are no value (AG-04 Part 2)", () => {
  it.each([
    [R.instructions, "instructions"],
    [Q.name, "name"],
    [R.where, "where"],
    [R.tools, "tools"],
    [Q.approvals, "approvals"],
    [Q.starts, "starts"],
    [Q.finishes, "finishes"],
    [Q.produced, "output"],
  ])("Not shared can be the answer to %s, and saves", (title, key) => {
    const props = paste();
    toReview();
    openQuestion(title === Q.starts && reviewLines(title).length === 0 ? R.ownStarts : title);
    say("not_shared");
    next();
    save();
    const input = added(props);
    expect(input.states).toEqual({ [key]: "not_shared" });
    if (key === "name") expect(input).toMatchObject({ name: null });
    if (key === "where") expect(input).toMatchObject({ model: "", harness: null });
    if (key === "tools") expect(input.builtInTools).toBeUndefined();
    // What the file says of it is not kept either.
    if (["name", "instructions", "where", "tools", "approvals"].includes(key)) expect(input.file).toEqual({ format: "claude-code" });
    if (key === "instructions") expect(JSON.stringify(input)).not.toContain("draft a one-page letter");
  });

  it("holds the answer while the state is on, and gives it back when it is taken off", () => {
    const props = paste();
    toReview();
    openQuestion(R.tools);
    say("dynamic");
    expect(screen.getByTestId("answer-state").previousElementSibling?.hasAttribute("inert")).toBe(true);
    next();
    expect(reviewLines(R.tools)).toEqual(["ToolsChosen during the runYou said"]);
    openQuestion(R.tools);
    say("dynamic");
    say("partial");
    next();
    expect(reviewLines(R.tools)).toEqual(["ToolsRead, Write · Some of itFrom the file"]);
    save();
    expect(added(props)).toMatchObject({ builtInTools: ["Read", "Write"], states: { tools: "partial" } });
  });

  it("Skip is still Not recorded: nothing is stored for it", () => {
    const props = paste();
    toReview();
    save();
    expect(added(props).states).toBeUndefined();
    expect(added(props).from).not.toHaveProperty("output");
  });

  it("the not-enough line shows only when the instructions are Not shared, and saving is not blocked", () => {
    const props = paste();
    toReview();
    openQuestion(R.tools);
    say("not_shared");
    next();
    expect(screen.queryByText(ANSWER_COPY.notEnough)).toBeNull();
    openQuestion(R.instructions);
    say("unknown");
    next();
    expect(screen.queryByText(ANSWER_COPY.notEnough)).toBeNull();
    openQuestion(R.instructions);
    say("not_shared");
    next();
    expect(screen.getByTestId("review-note").textContent).toBe("Example of use. Not enough to recreate the agent.");
    save();
    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });
});

describe("an agent picked on a path (AG-04)", () => {
  const paths = (current: AgentCurrent) => ({ agents: [{ id: "a1", label: "2 · Letter drafter", current: () => current }], steps: [], onChangeAgent: vi.fn(), onAddInside: vi.fn() });
  const open = (current: AgentCurrent, path: "change" | "ownRun") => {
    const held = paths(current);
    render(<AddAgentDialog open onOpenChange={vi.fn()} nextNumber={4} onAdd={vi.fn()} paths={held} />);
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${RECORDING_COPY.paths[path].label}`) }));
    next();
    fireEvent.click(screen.getByRole("radio", { name: "2 · Letter drafter" }));
    next();
    return held;
  };

  it("a change can take Not shared off, and the new answer is saved", () => {
    const held = open({ ...THERE, instructions: "", states: { instructions: "not_shared" } }, "change");
    fireEvent.click(screen.getByRole("checkbox", { name: RECORDING_COPY.changes.instructions }));
    say("not_shared");
    fireEvent.change(screen.getByRole("textbox", { name: AGENT_DIALOG_COPY.instructions }), { target: { value: "Draft one page" } });
    toReview();
    save();
    expect(held.onChangeAgent.mock.calls[0][1]).toMatchObject({ instructions: "Draft one page", from: { instructions: { from: "you" } } });
    expect(held.onChangeAgent.mock.calls[0][1].states).toBeUndefined();
  });

  it("one run's Not shared leaves when the agent starts as it says", () => {
    const held = open({ ...THERE, from: { starts: { from: "file" } } }, "ownRun");
    expect(questionTitle()).toBe(R.ownStarts);
    say("not_shared");
    toReview();
    save();
    const input = held.onChangeAgent.mock.calls[0][1];
    expect(input.behaviour.starts).toEqual([{ on: "asked" }]);
    expect(input.states).toEqual({});
    expect(input.from.starts).toEqual({ from: "file" });
  });
});

describe("saving an agent that is there (AG-04)", () => {
  const payload = {
    system_prompt: "Draft a letter",
    model: "Haiku 5.5",
    runs: { how: "schedule", detail: "Hourly" },
    answer_from: { instructions: { from: "file" } },
    agent_file: { format: "claude-code", path: ".claude/agents/a.md", text: "Draft a letter" },
    version: 2,
    previous: [{ version: 1, setup: { system_prompt: "An older letter", model: "Haiku 5.5" } }],
  };
  const view = { id: "a1", kind: "agent", name: "Drafter", instructions: "Draft a letter", payload, runs: payload.runs } as unknown as Parameters<typeof saveAgent>[0];
  const input = { kind: "agent", name: "Drafter", model: "Haiku 5.5", harness: null, tools: [] } as AddAgentInput;
  const written = (over: Partial<AddAgentInput>) => {
    const onExtras = vi.fn();
    const onRuns = vi.fn();
    const onInstructions = vi.fn();
    const h = new Proxy({ onExtras, onRuns, onInstructions }, { get: (own, key) => (own as Record<string | symbol, unknown>)[key] ?? vi.fn() }) as unknown as Parameters<typeof saveAgent>[2];
    saveAgent(view, { ...input, ...over }, h);
    return { extras: Object.assign({}, ...onExtras.mock.calls.map(([, patch]) => patch)) as Record<string, unknown>, onRuns, onInstructions };
  };

  it("Not shared takes the instructions out of the versions before it, and out of what a new version is made from", () => {
    const over = { from: { instructions: { from: "you" as const } }, states: { instructions: "not_shared" as const }, file: { format: "claude-code" as const, path: ".claude/agents/a.md" } };
    const { extras, onInstructions } = written(over);
    expect(onInstructions).toHaveBeenCalledWith("a1", "");
    expect(extras).toMatchObject({ answer_state: { instructions: "not_shared" }, answer_from: { instructions: { from: "you" } } });
    expect(JSON.stringify(extras)).not.toContain("letter");
    expect(JSON.stringify(setupOf(setupBefore(view, { ...input, ...over })))).not.toContain("letter");
  });

  it("clears the older record of when it starts once that is not shared, and writes nothing of a state that did not change", () => {
    expect(written({ states: { starts: "not_shared" } }).onRuns).toHaveBeenCalledWith("a1", null);
    expect(written({ instructions: "Draft a letter", from: { instructions: { from: "file" } } }).extras).not.toHaveProperty("answer_from");
  });
});

describe("a team's review (AG-04)", () => {
  const current: TeamCurrent = { name: "Newsletter", purpose: "", instructions: "Write it", pattern: "lead", workspace: null, behaviour: null, work: teamWorkOf({ pattern: "lead" }, ["a", "b"]), from: { pattern: { from: "you" } } };
  const open = () => {
    const onSave = vi.fn();
    render(<AddTeamDialog open onOpenChange={vi.fn()} nextNumber={3} current={current} agents={[{ id: "a", label: "3.1 · Planner" }, { id: "b", label: "3.2 · Writer" }]} edit={{ title: "Team 3", onSave }} />);
    return onSave;
  };

  it("has the same groups; a changed answer is the builder's, and Not shared saves with the line", () => {
    const onSave = open();
    expect(groups()).toEqual(["Setup", "Work", "Output"]);
    expect(linesIn("Setup")).toEqual(["NameNewsletter", "Agents3.1 · Planner, 3.2 · WriterYou said", "Instructions2 words"]);
    expect(linesIn("Output")).toEqual(["How it was put togetherNot recordedAnswer"]);
    openQuestion(TEAM_DIALOG_COPY.questions.finish);
    fireEvent.click(screen.getByRole("radio", { name: "A person chose" }));
    next();
    openQuestion(TEAM_DIALOG_COPY.questions.agents);
    say("not_shared", 1);
    next();
    expect(screen.getByTestId("review-note").textContent).toBe(ANSWER_COPY.notEnough);
    save();
    const input: AddTeamInput = onSave.mock.calls[0][0];
    expect(input.instructions).toBeUndefined();
    expect(input.states).toEqual({ instructions: "not_shared" });
    expect(input.from).toEqual({ pattern: { from: "you" }, instructions: { from: "you" }, on_finish: { from: "you" } });
  });
});

describe("what a save writes of a team (AG-08)", () => {
  const saved = (payload: Record<string, unknown>, over: Partial<AddTeamInput>) => {
    const view = { id: "t", kind: "team", name: "Newsletter", instructions: "", payload, insideRows: [{ id: "a", label: "3.1 · Planner" }, { id: "b", label: "3.2 · Writer" }] } as unknown as Parameters<typeof saveTeam>[0];
    const onExtras = vi.fn();
    const onAddTeamAgents = vi.fn();
    const h = new Proxy({ onExtras, onAddTeamAgents }, { get: (own, key) => (own as Record<string | symbol, unknown>)[key] ?? vi.fn() }) as unknown as Parameters<typeof saveTeam>[2];
    const was = teamCurrent(view);
    saveTeam(view, { name: "Newsletter", agents: [], pattern: was.pattern, work: was.work, workspace: was.workspace, ...over }, h);
    return { extras: Object.assign({}, ...onExtras.mock.calls.map(([, patch]) => patch)) as Record<string, unknown>, onExtras, onAddTeamAgents, was };
  };

  it("nothing when nothing changed; an earlier pattern's sentences once, on the first edit", () => {
    expect(saved({ pattern: "lead" }, {}).onExtras).not.toHaveBeenCalled();
    const { extras, was } = saved({ pattern: "lead" }, { purpose: "Letters" });
    expect(extras).toEqual({ purpose: "Letters", links: was.work.links, lead: "a" });
    expect(saved({ pattern: "lead", links: was.work.links, lead: "a" }, { purpose: "Letters" }).extras).toEqual({ purpose: "Letters" });
  });

  it("the new output in place of what happened when it finished", () => {
    const { extras } = saved({ on_finish: { how: "kept" }, links: [] }, { work: { links: [], decides: null, lead: null, output: { how: "voted" } } });
    expect(extras).toEqual({ output: { how: "voted" }, on_finish: null });
  });

  it("a sentence that names an agent added here waits for it; the others are written at once", () => {
    const links = [{ kind: "sends" as const, from: { agent: "a" }, to: { agent: "new-1" } }];
    const { extras, onAddTeamAgents } = saved({}, { agents: [{ kind: "agent", name: "Editor", model: "Haiku 5.5", harness: null, tools: [], key: "new-1" }], work: { links, decides: null, lead: "b", output: null } });
    expect(extras).toEqual({ lead: "b" });
    expect(onAddTeamAgents).toHaveBeenCalledWith("t", [expect.objectContaining({ key: "new-1" })], { links });
  });
});

describe("how many at once (AG-08)", () => {
  const view = (payload: Record<string, unknown>) => ({ id: "a1", kind: "agent", name: "Drafter", instructions: "", payload: { model: "Haiku 5.5", ...payload }, runs: null }) as unknown as Parameters<typeof saveAgent>[0];
  const written = (payload: Record<string, unknown>, over: Partial<AddAgentInput>) => {
    const onExtras = vi.fn();
    const h = new Proxy({ onExtras }, { get: (own, key) => (own as Record<string | symbol, unknown>)[key] ?? vi.fn() }) as unknown as Parameters<typeof saveAgent>[2];
    saveAgent(view(payload), { kind: "agent", name: "Drafter", model: "Haiku 5.5", harness: null, tools: [], ...over } as AddAgentInput, h);
    return Object.assign({}, ...onExtras.mock.calls.map(([, patch]) => patch)) as Record<string, unknown>;
  };
  it("keeps the limit apart from how many did, over 20 too, and one at a time only where it was said", () => {
    const starts = [{ on: "schedule" as const }];
    expect(written({ starts }, { behaviour: { starts, finishes: null, atOnce: 45 }, counts: { limit: 120, one: false } })).toMatchObject({ at_once: 45, at_once_limit: 120 });
    expect(written({ starts }, { behaviour: { starts, finishes: null, atOnce: null }, counts: { limit: "run", one: true } })).toMatchObject({ at_once: 1, at_once_limit: "run" });
    expect(written({ starts }, { behaviour: { starts, finishes: null, atOnce: null } })).toEqual({});
    expect(written({ starts, at_once_limit: 3 }, { behaviour: { starts, finishes: null, atOnce: null } })).toEqual({ at_once_limit: null });
  });
});
