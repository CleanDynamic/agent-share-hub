// RT-03 Parts 2 to 5: a server by hand, a pasted config, another model, and how a custom tool is drawn and detailed.

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AnotherModelDialog } from "./AnotherModelDialog";
import { AddToolDialog, TOOL_DIALOG_COPY, type AddToolDialogProps } from "./AddToolDialog";
import { ModelPicker } from "./ModelPicker";
import { next, questionTitle } from "./progressionKit";
import { readSections } from "@/lib/build/tileSections";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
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

const toolButton = () => screen.getByRole("button", { name: /(^|, )Tool$/ });
const option = (name: string) => screen.getByRole("option", { name });

describe("Add a tool: a server the registry doesn't list (Part 2)", () => {
  it("offers the two rows after a rule, with or without a query", () => {
    open();
    fireEvent.click(toolButton());
    expect(screen.getByTestId("picker-rule")).toBeTruthy();
    expect(option(TOOL_DIALOG_COPY.anotherServer)).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Find a tool" }), { target: { value: "Higgsfield" } });
    const names = screen.getAllByRole("option").map((row) => row.textContent);
    expect(names.slice(-2)).toEqual([TOOL_DIALOG_COPY.anotherServer, `{ }${TOOL_DIALOG_COPY.pasteConfig}`]);
  });

  it("asks Name, Link, Where it ran and Made by, goes back to the picker, and goes on with MCP server chosen", () => {
    const props = open();
    fireEvent.click(toolButton());
    fireEvent.click(option(TOOL_DIALOG_COPY.anotherServer));
    expect(questionTitle()).toBe("Which MCP server?");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a tool · Question 1 of 5");
    const rows = within(screen.getByTestId("server-by-hand")).getAllByTestId("field-row");
    expect(rows.map((row) => row.firstChild?.textContent)).toEqual(["Name", "Link", "Where it ran", "Made by"]);
    expect((screen.getByTestId("progression-next") as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByTestId("progression-back"));
    expect(questionTitle()).toBe("Which tool?");

    fireEvent.click(toolButton());
    fireEvent.click(option(TOOL_DIALOG_COPY.anotherServer));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Blender MCP" } });
    fireEvent.change(screen.getByLabelText("Link"), { target: { value: "github.com/ahujasid/blender-mcp" } });
    fireEvent.click(screen.getByRole("radio", { name: "Local (stdio)" }));
    fireEvent.click(screen.getByRole("radio", { name: "Blender" }));
    fireEvent.click(screen.getByRole("radio", { name: "Someone else" }));
    next();
    expect(questionTitle()).toBe("How was it connected?");
    expect(screen.getByRole("button", { name: "MCP server" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("radio", { name: "Local (stdio)", checked: true })).toBeTruthy();
    for (let i = 0; i < 4; i += 1) next();
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(props.onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        service: "Blender MCP",
        connection: "mcp",
        runsAt: "local",
        custom: { custom: true, kind: "server", name: "Blender MCP", link: "github.com/ahujasid/blender-mcp", runs_at: "local", made_by: "other" },
      }),
    );
  });
});

describe("Add a tool: a pasted config (Part 3)", () => {
  it("lists the servers found and the values not saved, by name, and adds one tile per server", async () => {
    const props = open();
    fireEvent.click(toolButton());
    fireEvent.click(option(TOOL_DIALOG_COPY.pasteConfig));
    expect(questionTitle()).toBe("Paste an MCP config");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a tool");
    expect((screen.getByTestId("progression-primary") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "MCP config" }), {
      target: { value: '{ "mcpServers": { "higgsfield": { "url": "https://mcp.higgsfield.ai" }, "blender": { "command": "uvx", "args": ["blender-mcp"] }, "replicate": { "command": "npx", "args": ["-y", "replicate-mcp"], "env": { "REPLICATE_API_TOKEN": "r8_9fKq0000000000000000000000000000000" } } } }' },
    });
    expect(screen.getAllByTestId("found-server").map((row) => row.textContent)).toEqual(["HiggsfieldRemote (HTTP) · listed", "BLblenderLocal (stdio) · uvx blender-mcp", "ReplicateLocal (stdio) · npx replicate-mcp · listed"]);
    expect(screen.getAllByTestId("not-saved").map((line) => line.textContent)).toEqual(["Not saved: the value of REPLICATE_API_TOKEN."]);
    expect(document.body.textContent).not.toContain("r8_9fKq0000");
    const add = screen.getByTestId("progression-primary");
    expect(add.textContent).toBe("Add 3");
    await act(async () => fireEvent.click(add));
    expect(props.onAdd).toHaveBeenCalledTimes(3);
    expect(vi.mocked(props.onAdd!).mock.calls.map(([input]) => [input.service, input.runsAt, input.custom?.link ?? null])).toEqual([
      ["Higgsfield", "web", null],
      ["blender", "local", "blender-mcp"],
      ["Replicate", "local", null],
    ]);
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("ModelPicker: another model (Part 4)", () => {
  const openAnother = () => {
    fireEvent.click(screen.getByRole("button", { name: "model" }));
    fireEvent.click(screen.getByRole("option", { name: "Another model" }));
  };

  it("a name alone saves as a typed model did", () => {
    const onChange = vi.fn();
    const onEntry = vi.fn();
    render(<ModelPicker tool={null} anyWithoutTool value={null} onChange={onChange} onEntry={onEntry} phone={false} />);
    openAnother();
    expect(questionTitle()).toBe("Which model?");
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a model");
    const rows = within(screen.getByTestId("another-model")).getAllByTestId("field-row");
    expect(rows.map((row) => row.firstChild?.textContent)).toEqual(["Name", "Kind", "Built on", "Ran in", "Link"]);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My merge" } });
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(onChange).toHaveBeenCalledWith("My merge");
    expect(onEntry).not.toHaveBeenCalled();
  });

  it("with its kind and link, a caller that keeps entries gets the whole entry", () => {
    const onChange = vi.fn();
    const onEntry = vi.fn();
    render(<ModelPicker tool={null} anyWithoutTool value={null} onChange={onChange} onEntry={onEntry} phone={false} />);
    openAnother();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Desk chart style" } });
    fireEvent.click(screen.getByRole("radio", { name: "LoRA" }));
    fireEvent.change(screen.getByLabelText("Link"), { target: { value: "huggingface.co/me/desk-chart" } });
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(onEntry).toHaveBeenCalledWith({ custom: true, kind: "model", name: "Desk chart style", model_kind: "lora", link: "huggingface.co/me/desk-chart" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("where the caller keeps only a name, only Name is asked", () => {
    render(<ModelPicker tool={null} anyWithoutTool value={null} onChange={vi.fn()} phone={false} />);
    openAnother();
    expect(within(screen.getByTestId("another-model")).getAllByTestId("field-row").map((row) => row.firstChild?.textContent)).toEqual(["Name"]);
  });
});

describe("ModelPicker: a custom model it already holds", () => {
  const LORA = { custom: true as const, kind: "model" as const, name: "Desk chart style", model_kind: "lora" as const, link: "huggingface.co/me/desk-chart" };

  it("shows it by its name, and Another model opens on it", () => {
    const onEntry = vi.fn();
    render(<ModelPicker tool={null} anyWithoutTool value={LORA} onChange={vi.fn()} onEntry={onEntry} phone={false} />);
    const button = screen.getByRole("button", { name: "model Desk chart style" });
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("option", { name: "Another model" }));
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Desk chart style");
    expect(screen.getByRole("radio", { name: "LoRA" }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByLabelText("Link") as HTMLInputElement).value).toBe("huggingface.co/me/desk-chart");
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(onEntry).toHaveBeenCalledWith(LORA);
  });

  it("Built on offers every kind of model, and the kind its tool runs first once Ran in is set", () => {
    const onEntry = vi.fn();
    const heads = () => {
      fireEvent.click(screen.getByRole("button", { name: /^Built on/ }));
      return screen.getAllByTestId("model-group").map((head) => head.textContent);
    };
    const started = render(<AnotherModelDialog max={40} start="Workshop style" onName={vi.fn()} onEntry={onEntry} onClose={vi.fn()} />);
    expect(heads()).toEqual(["Text models", "Image models", "Video models", "Audio models", "Music models", "Decision models"]);
    started.unmount();
    render(<AnotherModelDialog max={40} startEntry={{ custom: true, kind: "model", name: "Workshop style", ran_in: "comfyui" }} start="Workshop style" onName={vi.fn()} onEntry={onEntry} onClose={vi.fn()} />);
    expect(heads().slice(0, 2)).toEqual(["Image models", "Text models"]);
    fireEvent.click(screen.getByRole("option", { name: "FLUX.2 [klein] 9B" }));
    fireEvent.click(screen.getByTestId("progression-primary"));
    expect(onEntry).toHaveBeenCalledWith({ custom: true, kind: "model", name: "Workshop style", built_on: "FLUX.2 [klein] 9B", ran_in: "comfyui" });
  });

  it("Built on, inside the window, asks for a name only, so the window never opens a copy of itself", () => {
    render(<ModelPicker tool={null} anyWithoutTool value={null} onChange={vi.fn()} onEntry={vi.fn()} phone={false} />);
    fireEvent.click(screen.getByRole("button", { name: "model" }));
    fireEvent.click(screen.getByRole("option", { name: "Another model" }));
    fireEvent.click(screen.getByRole("button", { name: "Built on" }));
    fireEvent.click(screen.getByRole("option", { name: "Another model" }));
    const windows = screen.getAllByTestId("another-model");
    expect(windows).toHaveLength(2);
    expect(within(windows[1]).getAllByTestId("field-row").map((row) => row.firstChild?.textContent)).toEqual(["Name"]);
  });
});

describe("a custom tool in the details panel (Part 5)", () => {
  it("shows its link and who made it", () => {
    const payload = { service: { custom: true, kind: "server", name: "Blender MCP", link: "github.com/ahujasid/blender-mcp", made_by: "other" }, connection: "mcp", runs_at: "local" };
    const { sections } = readSections({ kind: "tool", id: "t", service: "Blender MCP", scopes: "", usedBy: [], connection: "mcp", runsAt: "local", toolsUsed: [], payload } as never, {} as never);
    const tool = sections.find((section) => section.key === "tool");
    expect(JSON.stringify(tool)).toContain("github.com/ahujasid/blender-mcp");
    expect(JSON.stringify(tool)).toContain("Someone else");
  });
});
