// RT-06: the prompt's models list, and the window that adds a subagent.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Json } from "@/integrations/supabase/types";
import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { AddSubagentDialog, SUBAGENT_DIALOG_COPY, countField } from "./AddSubagentDialog";
import { PROMPT_MODELS_COPY, PromptModelsField } from "./PromptModelsField";

afterEach(cleanup);

const node = (id: string, type: string, payload: Record<string, unknown>, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position: 1, type, title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

function open(payload: Record<string, unknown>, children: NodeTree[] = [], inSession = false) {
  const [step] = buildSteps([node("p1", "prompt", { text: "Build it", ...payload }, children)]);
  const onChange = vi.fn();
  render(<PromptModelsField step={step} tool={null} phone={false} main={inSession ? undefined : { model: step.model, onChange: vi.fn() }} onChange={onChange} />);
  return onChange;
}
const rows = () => screen.queryAllByTestId("prompt-model-row");
const MODELS = { model: "Opus 5.5", models: [{ model: "Opus 5.5", role: "main" }, { model: "Haiku 5.5", role: "generator" }] };

describe("a prompt's models", () => {
  it("is only Add a model while there is one", () => {
    const onChange = open({ model: "Opus 5.5" });
    expect(rows()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: PROMPT_MODELS_COPY.add }));
    expect(rows()).toHaveLength(2);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("lists each model with its role, and takes one off", () => {
    const onChange = open(MODELS);
    expect(rows()).toHaveLength(2);
    expect(within(rows()[0]).getByText("Primary")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: PROMPT_MODELS_COPY.role(2) })).toHaveTextContent("Generator");
    fireEvent.click(screen.getByRole("button", { name: PROMPT_MODELS_COPY.remove(2) }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("leaves the first to the session's line, and shows a subagent's model without a way to change it", () => {
    open({}, [node("s1", "agent_config", { subagent: true, model: "Haiku 5.5" }, [], "p1")], true);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("Haiku 5.5");
    expect(within(rows()[0]).getByText("Subagent")).toBeInTheDocument();
    expect(within(rows()[0]).queryByRole("button")).toBeNull();
  });
});

describe("Add a subagent", () => {
  it("adds what was said to the step it was opened on", () => {
    const onAdd = vi.fn();
    const onClose = vi.fn();
    render(<AddSubagentDialog into={{ id: "p1", number: "6", tool: "Claude Code" }} onClose={onClose} onAdd={onAdd} />);
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    type(SUBAGENT_DIALOG_COPY.name, "Read the constants");
    type(SUBAGENT_DIALOG_COPY.returned, "Five constants");
    type(SUBAGENT_DIALOG_COPY.messages, "9");
    fireEvent.submit(screen.getByLabelText(SUBAGENT_DIALOG_COPY.name).closest("form") as HTMLFormElement);
    expect(onAdd).toHaveBeenCalledWith("p1", { title: "Read the constants", model: null, returned: "Five constants", messages: 9 });
    expect(onClose).toHaveBeenCalled();
  });

  it("reads a count as a whole number or nothing", () => {
    expect(["", "1,204", "nine"].map(countField)).toEqual([undefined, 1204, null]);
  });
});
