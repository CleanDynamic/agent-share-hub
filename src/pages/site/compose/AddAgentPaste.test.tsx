// AG-03 Parts 2 and 3: "Paste its file": what the file says fills the controls, only what it does not say is asked, no key in it is
// shown or saved, and the file goes with the agent.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanExtras } from "@/lib/build/tileExtras";
import { setupChanged } from "@/lib/build/agentVersions";

import { AGENT_DIALOG_COPY, AddAgentDialog, type AddAgentDialogProps } from "./AddAgentDialog";
import { PASTE_FILE_COPY } from "./AgentFileField";
import { RECORDING_COPY } from "./AgentPathFields";
import { AgentTeamDetails } from "./AgentTeamDetails";
import { next, questionTitle } from "./progressionKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const FILE = "---\nname: estate-letter-drafter\ndescription: Drafts the client letter\nmodel: haiku\ntools: Read, Write\n---\nWhen a calculation is saved, draft a one-page letter.";
const SESSION = { number: 8, mode: "risky" as const, harness: "claude-code", model: "Opus 5.5" };

function open(over: Partial<AddAgentDialogProps> = {}) {
  const props = { open: true, onOpenChange: vi.fn(), nextNumber: 4, onAdd: vi.fn(), onTeam: vi.fn(), inherited: { session: SESSION }, ...over };
  render(<AddAgentDialog {...props} />);
  fireEvent.click(screen.getByRole("button", { name: RECORDING_COPY.paste }));
  return props;
}
const box = () => screen.getByRole("textbox", { name: PASTE_FILE_COPY.box }) as HTMLTextAreaElement;
const paste = (value: string) => fireEvent.change(box(), { target: { value } });
const primary = () => screen.getByTestId("progression-primary") as HTMLButtonElement;
const left = () => screen.queryAllByTestId("left-row").map((row) => row.textContent);
const readRows = () => screen.getAllByTestId("read-row").map((row) => row.textContent);

describe("Paste its file (AG-03 Part 2)", () => {
  it("reads the file into rows, and says what is left, worked out from the questions", () => {
    open();
    expect(questionTitle()).toBe("Paste its file");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add an agent · An agent I made");
    expect(primary().disabled).toBe(true);
    paste(FILE);
    expect(readRows()).toEqual(["Estate letter drafter", "Haiku 5.5", "Read, Write · built in", "9 words"]);
    expect(screen.getByText("2 to 4 left to answer")).toBeTruthy();
    expect(left()).toEqual(["What starts it?", "What did it produce?"]);
  });

  it("Next goes only to what is left, Back returns to the file, and Save keeps it with the agent", () => {
    const props = open();
    paste(FILE);
    fireEvent.click(primary());
    expect(questionTitle()).toBe("What starts it?");
    fireEvent.click(screen.getByTestId("progression-back"));
    expect(box().value).toBe(FILE);
    fireEvent.click(primary());
    fireEvent.click(screen.getByRole("checkbox", { name: "When something happened" }));
    next();
    // AG-09: it starts on its own, so what it remembers is asked too, though it was not when Next was pressed.
    expect(questionTitle()).toBe(AGENT_DIALOG_COPY.questions.memory);
    next();
    expect(questionTitle()).toBe("What did it produce?");
    next();
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(props.onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Estate letter drafter",
        purpose: "Drafts the client letter",
        harness: "claude-code",
        model: "Haiku 5.5",
        tools: [],
        builtInTools: ["Read", "Write"],
        instructions: "When a calculation is saved, draft a one-page letter.",
        file: { format: "claude-code", text: FILE },
      }),
    );
  });

  it("a file that names memory has it asked, with the file's word filled in; another file takes it back (AG-09)", () => {
    const props = open();
    paste(FILE.replace("tools: Read", "memory: project\ntools: Read"));
    expect(left()).toEqual(["What starts it?", AGENT_DIALOG_COPY.questions.memory, "What did it produce?"]);
    paste(FILE);
    expect(left()).toEqual(["What starts it?", "What did it produce?"]);
    paste(FILE.replace("tools: Read", "memory: project\ntools: Read"));
    fireEvent.click(primary());
    next();
    expect(questionTitle()).toBe(AGENT_DIALOG_COPY.questions.memory);
    next();
    next();
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ memory: "memory: project", from: expect.objectContaining({ memory: { from: "file" } }) }));
  });

  it("a schedule has its end asked straight after it, though it was not on the list when Next was pressed (AG-09)", () => {
    open();
    paste(FILE);
    fireEvent.click(primary());
    fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" }));
    const titles = [];
    while (!screen.queryByTestId("progression-review")) {
      next();
      if (!screen.queryByTestId("progression-review")) titles.push(questionTitle());
    }
    expect(titles).toEqual([AGENT_DIALOG_COPY.questions.scheduleEnds, AGENT_DIALOG_COPY.questions.memory, "What did it produce?"]);
  });

  it("what a file does not say is asked: no session, no model, no instructions", () => {
    open({ inherited: null });
    paste("---\nname: helper\nmodel: inherit\ncolor: red\n---\n");
    expect(left()).toEqual(["What are its instructions?", "Where did it work, and on which model?", "Which tools could it use?", "What could it do without asking?", "What starts it?", "What did it produce?"]);
    expect(screen.getByText(PASTE_FILE_COPY.left(6, 8))).toBeTruthy();
  });

  it("one that names no model ran on its session's", () => {
    const props = open();
    paste("---\nname: helper\ntools: Read\ncolor: red\n---\nHelp.");
    expect(left()).toEqual(["What starts it?", "What did it produce?"]);
    fireEvent.click(primary());
    next();
    next();
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ model: "Opus 5.5" }));
  });

  it("a key never shows and is never saved, and is named", () => {
    open();
    paste("---\nname: x\ncolor: red\nmcpServers:\n  a:\n    env:\n      DOCS_PASS: hunter2\n---\nGo.");
    expect(box().value).not.toContain("hunter2");
    expect(document.body.textContent).not.toContain("hunter2");
    expect(screen.getByTestId("not-saved").textContent).toBe("Not saved: the value of DOCS_PASS.");
  });

  it("asks which harness when the text does not say", () => {
    open();
    paste("---\nname: helper\ndescription: Helps\n---\nHelp.");
    expect(screen.getByRole("button", { name: PASTE_FILE_COPY.format })).toBeTruthy();
    paste(FILE);
    expect(screen.queryByRole("button", { name: PASTE_FILE_COPY.format })).toBeNull();
  });

  it("a dropped AGENTS.md is no agent, and can be added as a file", async () => {
    const onAddFile = vi.fn();
    const props = open({ paths: { agents: [], steps: [], onChangeAgent: vi.fn(), onAddInside: vi.fn(), onAddFile } });
    const agents = new File(["Use tabs."], "AGENTS.md", { type: "text/markdown" });
    if (!agents.text) agents.text = () => Promise.resolve("Use tabs.");
    fireEvent.drop(screen.getByTestId("paste-agent-file"), { dataTransfer: { files: [agents] } });
    await waitFor(() => expect(screen.getByText(PASTE_FILE_COPY.context("AGENTS.md"))).toBeTruthy());
    expect(primary().disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: PASTE_FILE_COPY.addFile }));
    expect(onAddFile.mock.calls[0][0].name).toBe("AGENTS.md");
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("text cleared, or another path, takes the file's answers with it", () => {
    const props = open();
    paste(FILE);
    fireEvent.click(screen.getByTestId("progression-back"));
    expect((screen.getByRole("radio", { name: /^An agent I made/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /^An agent I used/ }));
    next();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Other" } });
    while (screen.queryByTestId("progression-next")) next();
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(vi.mocked(props.onAdd).mock.calls[0][0]).not.toHaveProperty("file");
    expect(vi.mocked(props.onAdd).mock.calls[0][0]).not.toHaveProperty("builtInTools");
  });

  it("a built-in tool is shown apart, and can be taken out", () => {
    open({ inherited: null });
    paste(FILE);
    fireEvent.click(primary());
    // Approvals first: with no session it is left to answer.
    next();
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: `Edit: ${RECORDING_COPY.questions.tools}` }));
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.removeBuiltIn("Write") }));
    expect(within(screen.getByTestId("agent-tools")).queryByText("Write")).toBeNull();
    expect(within(screen.getByTestId("agent-tools")).getByText("Read")).toBeTruthy();
  });
});

describe("kept with the agent (AG-03 Part 3)", () => {
  it("the writer takes a key out, refuses a file too long, and a changed file is a changed setup", () => {
    const cleaned = cleanExtras("agent_config", { agent_file: { format: "claude-code", text: "---\nmcpServers:\n  a:\n    env:\n      P: hunter2\n---\n" }, built_in_tools: ["Read", "Read", ""] });
    expect(JSON.stringify(cleaned)).not.toContain("hunter2");
    expect(cleaned.built_in_tools).toEqual(["Read"]);
    expect(() => cleanExtras("agent_config", { agent_file: { format: "codex", text: "a".repeat(50_001) } })).toThrow(/50,000/);
    expect(setupChanged({ built_in_tools: ["Read"] }, { built_in_tools: ["Read", "Write"] })).toBe(true);
  });

  it("the panel says its source, and copies its instructions and setup from the file", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", Object.assign(Object.create(window.navigator), { clipboard: { writeText } }));
    const tree = [{ id: "a1", type: "agent_config", parent_id: null, position: 1, title: "Drafter", payload: { agent_file: { format: "claude-code", text: FILE } }, children: [] }] as never;
    render(<AgentTeamDetails id="a1" kind="agent" tree={tree} />);
    fireEvent.click(screen.getByRole("button", { name: "1 more: agent file" }));
    const source = screen.getByTestId("details-source");
    expect(source.textContent).toContain("Claude Code agent file (.claude/agents)");
    expect(screen.queryByTestId("details-source-text")).toBeNull();
    fireEvent.click(within(source).getByRole("button", { name: "More detail" }));
    expect(screen.getByTestId("details-source-text").textContent).toBe(FILE);
    fireEvent.click(screen.getByRole("button", { name: "Copy instructions" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("When a calculation is saved, draft a one-page letter."));
    fireEvent.click(screen.getByRole("button", { name: "Copy setup" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(FILE));
  });
});
