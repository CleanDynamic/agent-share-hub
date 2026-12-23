import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddToolDialog, CONNECTION_CHOICES, TOOL_DIALOG_COPY, type AddToolDialogProps } from "./AddToolDialog";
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

function open(over: Partial<AddToolDialogProps> = {}) {
  const props: AddToolDialogProps = { open: true, onOpenChange: vi.fn(), onAdd: vi.fn(), ...over };
  render(<AddToolDialog {...props} />);
  return props;
}

/** An option's accessible name: the tool's name, without the jobs that describe it. */
const nameOf = (option: HTMLElement): string => {
  const by = option.getAttribute("aria-labelledby");
  return (by ? document.getElementById(by)?.textContent : option.textContent) ?? "";
};
const toolButton = () => screen.getByRole("button", { name: /(^|, )Tool$/ });
const find = () => screen.getByRole("combobox", { name: "Find a tool" });
const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const skip = () => fireEvent.click(screen.getByTestId("progression-skip"));

function pickApp(name = "github") {
  fireEvent.click(toolButton());
  fireEvent.change(find(), { target: { value: name } });
  fireEvent.keyDown(find(), { key: "Enter" });
}

describe("Add › Tool, the Tool progression (SW-07 P1)", () => {
  it("asks five questions, one a screen, the app first and required", () => {
    open();
    expect(questionTitle()).toBe("Which tool?");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a tool · Question 1 of 5");
    expect(screen.queryByTestId("progression-skip")).toBeNull();
    expect((screen.getByTestId("progression-next") as HTMLButtonElement).disabled).toBe(true);
    pickApp();
    expect((screen.getByTestId("progression-next") as HTMLButtonElement).disabled).toBe(false);
    const titles = [questionTitle()];
    for (let i = 0; i < 4; i += 1) {
      next();
      titles.push(questionTitle());
    }
    expect(titles).toEqual(["Which tool?", "How was it connected?", "What did it do?", "Whose account did it use?", "What does it need?"]);
    next();
    expect(screen.getAllByTestId("review-row")).toHaveLength(5);
  });

  it("RT-02: lists every tool, apps and services first, AI tools too", () => {
    open();
    fireEvent.click(toolButton());
    // RT-09: the suggested apps all have an official MCP server (job 4), the first job Add a tool asks for, and lead the rest that do.
    expect(screen.getAllByRole("option").slice(0, 6).map(nameOf)).toEqual(["GitHub", "Supabase", "Stripe", "Slack", "Gmail", "Google Drive"]);
    fireEvent.click(screen.getByRole("option", { name: /^Show all/ }));
    const names = screen.getAllByRole("option").map(nameOf);
    expect(names).toEqual(expect.arrayContaining(["GitHub", "Stripe", "Supabase", "Gmail", "Vercel", "n8n", "Claude", "Higgsfield", "Lovable"]));
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("offers the six most used ways first and Show all 8 for the rest; the stored keys are unchanged", () => {
    expect(CONNECTION_CHOICES.map((choice) => choice.value)).toEqual(["mcp", "app", "code", "extension", "api_key", "automation", "plugin", "cli", "manual"]);
    open({ start: "connection" });
    const grid = () => within(screen.getByRole("group", { name: "Connection method" })).getAllByRole("button");
    expect(grid()).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Show all 8" }));
    // AG-06: copying by hand is a Manual step, so it is not among them.
    expect(grid()).toHaveLength(8);
    expect(screen.queryByRole("button", { name: "Show all 8" })).toBeNull();
  });

  it("asks where an MCP server ran on the same screen, Local (stdio) or Remote (HTTP)", () => {
    open({ start: "connection" });
    expect(screen.queryByRole("radio", { name: "Local (stdio)" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "MCP server" }));
    expect(screen.getByRole("radio", { name: "Local (stdio)" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Remote (HTTP)" })).toBeTruthy();
  });

  it("hands back the same payload as the old window for the answers both give, plus the new keys", () => {
    const props = open();
    pickApp();
    next();
    fireEvent.click(screen.getByRole("button", { name: "MCP server" }));
    fireEvent.click(screen.getByRole("radio", { name: "Local (stdio)" }));
    next();
    fireEvent.change(screen.getByLabelText("Actions performed"), { target: { value: " read issues " } });
    fireEvent.click(screen.getByRole("radio", { name: "Read and write" }));
    next();
    fireEvent.click(screen.getByRole("radio", { name: "A separate service account" }));
    next();
    fireEvent.change(screen.getByLabelText("Required plan"), { target: { value: " Team plan " } });
    fireEvent.change(screen.getAllByLabelText("Setup steps").find((el) => el.tagName === "TEXTAREA") as HTMLElement, { target: { value: "Create a token\n\n  Add GITHUB_TOKEN to the environment  " } });
    next();
    save();
    expect(props.onAdd).toHaveBeenCalledWith({
      service: "GitHub",
      connection: "mcp",
      scopes: "read issues",
      permissions: "write",
      plan: "Team plan",
      setup: ["Create a token", "Add GITHUB_TOKEN to the environment"],
      alternatives: [],
      runsAt: "local",
      account: "service",
      // RT-09: GitHub has its own server, which RT-04 takes as the answer.
      server: { official: true },
    });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("Skip saves nothing for its question, and the review says Not recorded", () => {
    const props = open();
    pickApp("  My CRM ");
    next();
    fireEvent.click(screen.getByRole("button", { name: "API key" }));
    skip();
    skip();
    skip();
    skip();
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent ?? "");
    expect(rows[1]).toContain("Not recorded");
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ service: "My CRM", connection: null, scopes: "", permissions: null, plan: "", setup: [], alternatives: [], runsAt: null, account: null });
  });

  it("says to name a key, never paste its value", () => {
    open({ start: "needs" });
    expect(screen.getByTestId("setup-key-hint").textContent).toBe(TOOL_DIALOG_COPY.setupKeyHint);
  });

  it("takes alternatives from the application picker, once each, never the application itself", () => {
    const props = open();
    pickApp();
    openReviewThenNeeds();
    const picker = within(screen.getByTestId("tool-alternatives")).getByRole("button", { name: /(^|, )Alternatives$/ });
    for (const name of ["gitlab", "gitlab", "github"]) {
      fireEvent.click(picker);
      fireEvent.change(find(), { target: { value: name } });
      fireEvent.keyDown(find(), { key: "Enter" });
    }
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["GitLab"]);
    next();
    save();
    expect((props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0].alternatives).toEqual(["GitLab"]);
  });

  it("an old tool stored as delegated opens on the review, every answer filled: Read and write with the builder's own account", () => {
    const onSave = vi.fn();
    open({
      onAdd: undefined,
      seed: { service: "Gmail", connection: "app", scopes: "Sent replies", permissions: "delegated", plan: "Free", setup: ["Turn on the API"], alternatives: ["Outlook"] },
      edit: { title: "Tool 3 · Gmail", onSave },
    });
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent ?? "");
    expect(rows.some((row) => row.includes("Not recorded"))).toBe(false);
    expect(rows[2]).toContain("Sent replies · Read and write");
    expect(rows[3]).toContain("The builder's own account");
    save();
    expect(onSave.mock.calls[0][0]).toMatchObject({ permissions: "write", account: "own" });
  });

  it("RT-04: asks which server only for an MCP server, the tool's own first", () => {
    const props = open();
    pickApp("higgsfield");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a tool · Question 1 of 6");
    next();
    fireEvent.click(screen.getByRole("button", { name: "API key" }));
    expect(screen.queryByLabelText("Which server")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "MCP server" }));
    expect(screen.getByLabelText("Which server")).toBeTruthy();
    expect(screen.getByTestId("own-server").textContent).toBe("Higgsfield's own · mcp.higgsfield.ai");
    fireEvent.click(screen.getByRole("radio", { name: "Remote (HTTP)" }));
    for (let i = 0; i < 5; i += 1) next();
    save();
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ service: "Higgsfield", connection: "mcp", runsAt: "web", server: { official: true } }));
  });

  it("RT-04: a link typed over it is another server, and clearing it goes back to the tool's own", () => {
    const props = open();
    pickApp("higgsfield");
    next();
    fireEvent.click(screen.getByRole("button", { name: "MCP server" }));
    const field = screen.getByLabelText("Which server");
    fireEvent.change(field, { target: { value: "github.com/someone/higgs-mcp" } });
    expect(screen.getByTestId("own-server").hidden).toBe(true);
    fireEvent.change(field, { target: { value: "" } });
    expect(screen.getByTestId("own-server").hidden).toBe(false);
    fireEvent.change(field, { target: { value: "github.com/someone/higgs-mcp" } });
    for (let i = 0; i < 5; i += 1) next();
    expect(screen.getAllByTestId("review-row")[1].textContent).toContain("MCP server · higgs-mcp");
    save();
    expect((props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0].server).toEqual({ custom: true, kind: "server", name: "higgs-mcp", link: "github.com/someone/higgs-mcp" });
  });

  it("RT-04: asks which models it ran, six then all, several at once, and the review names them", () => {
    const props = open();
    pickApp("higgsfield");
    next();
    next();
    expect(questionTitle()).toBe("Which models did it run?");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a tool · Question 3 of 6");
    const grid = () => within(screen.getByRole("group", { name: "Higgsfield: 15 models" })).getAllByRole("button");
    expect(grid()).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Show all 15" }));
    expect(grid()).toHaveLength(15);
    fireEvent.click(screen.getByRole("button", { name: "Seedance 2.5" }));
    fireEvent.click(screen.getByRole("button", { name: "Veo 3.1" }));
    fireEvent.click(screen.getByRole("button", { name: "Another model" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "House style" } });
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(screen.getByRole("button", { name: "House style" }).getAttribute("aria-pressed")).toBe("true");
    for (let i = 0; i < 4; i += 1) next();
    expect(screen.getAllByTestId("review-row")[2].textContent).toContain("Seedance 2.5, Veo 3.1, House style");
    save();
    expect((props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0].models).toEqual(["seedance-2-5", "veo-3-1", "House style"]);
  });

  it("RT-04: Skip leaves the server and the models unset", () => {
    const props = open();
    pickApp("higgsfield");
    next();
    fireEvent.click(screen.getByRole("button", { name: "MCP server" }));
    skip();
    fireEvent.click(screen.getByRole("button", { name: "Seedance 2.5" }));
    for (let i = 0; i < 4; i += 1) skip();
    save();
    const added = (props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(added).not.toHaveProperty("server");
    expect(added).not.toHaveProperty("models");
  });

  it("RT-04: a tool saved with both opens with both, and an older one is given neither", () => {
    const onSave = vi.fn();
    open({ onAdd: undefined, seed: { service: "Higgsfield", connection: "mcp", runsAt: "web", server: { official: true }, models: ["seedance-2-5"] }, edit: { title: "Tool 3 · Higgsfield", onSave } });
    save();
    expect(onSave.mock.calls[0][0]).toMatchObject({ server: { official: true }, models: ["seedance-2-5"] });
    cleanup();
    open({ onAdd: undefined, seed: { service: "Higgsfield", connection: "mcp", runsAt: "web" }, edit: { title: "Tool 3 · Higgsfield", onSave } });
    save();
    expect(onSave.mock.calls[1][0]).not.toHaveProperty("server");
  });

  it("is the step sheet on a phone", () => {
    phone = true;
    open();
    expect(screen.getByTestId("add-tool-dialog").getAttribute("data-motion")).toBe("sheet");
  });
});

function openReviewThenNeeds() {
  for (let i = 0; i < 5; i += 1) next();
  openQuestion(TOOL_DIALOG_COPY.questions.needs);
}
