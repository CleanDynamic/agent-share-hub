// TR-10 Part 2: a command is asked who ran it first, needs only the command, and records nothing that was not given.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { commandFactsOf } from "@/lib/build/commandFacts";
import { AddCommandDialog, COMMAND_DIALOG_COPY, type AddCommandDialogProps } from "./AddCommandDialog";

beforeEach(() => void vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const HOME = { number: "5", next: "5.6", harness: "Claude Code", inside: true };
const open = (over: Partial<AddCommandDialogProps> = {}) => {
  const onAdd = vi.fn();
  render(<AddCommandDialog open onOpenChange={() => undefined} home={HOME} onAdd={onAdd} {...over} />);
  return onAdd;
};
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Add a command", () => {
  it("asks who ran it first, naming the harness and the number it takes", () => {
    open();
    const rows = screen.getAllByTestId("choice-row").slice(0, 2).map((row) => row.textContent);
    expect(rows).toEqual(["Claude Code ran itGoes inside Step 5 as 5.6", "I ran it by handBecomes a manual step after Step 5"]);
    expect(screen.getByTestId("modal-status").textContent).toBe("Required: Command");
  });

  it("the harness's, with its output, its exit code and how long", () => {
    const onAdd = open();
    type("Command", "npx vitest run");
    type("Output", "1 failed");
    fireEvent.click(screen.getByLabelText(COMMAND_DIALOG_COPY.exit));
    type("Exit code", "1");
    type(COMMAND_DIALOG_COPY.duration, "1.8");
    fireEvent.click(screen.getByRole("button", { name: "Add to Step 5" }));
    expect(onAdd).toHaveBeenCalledWith("harness", { command: "npx vitest run", output: "1 failed", part: null, end: { kind: "exit", code: 1 }, durationMs: 1800 });
  });

  it("the builder's own goes after the step, and an exit code left empty is not recorded", () => {
    const onAdd = open();
    fireEvent.click(screen.getByLabelText(/I ran it by hand/));
    type("Command", "npm publish");
    fireEvent.click(screen.getByLabelText(COMMAND_DIALOG_COPY.exit));
    fireEvent.click(screen.getByRole("button", { name: "Add after Step 5" }));
    expect(onAdd).toHaveBeenCalledWith("builder", { command: "npm publish", output: "", part: null, end: { kind: "not_recorded" }, durationMs: null });
  });

  it("a step no harness worked in offers only by hand", () => {
    open({ home: { ...HOME, inside: false } });
    expect(screen.queryByLabelText(/Claude Code ran it/)).toBeNull();
    expect(screen.getByRole("button", { name: "Add after Step 5" })).toBeTruthy();
  });

  it("Edit starts from what is there and does not ask who ran it", () => {
    const onSave = vi.fn();
    open({ home: null, current: commandFactsOf({ command: "npm test", output: { text: "ok" }, end: { kind: "interrupted" }, duration_ms: 2000 }), edit: { id: "c", title: "npm test", eyebrow: "Command 5.4", place: "", onSave } as never });
    expect(screen.queryByText(COMMAND_DIALOG_COPY.who)).toBeNull();
    type("Command", "npm run test");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0][0]).toMatchObject({ command: "npm run test", output: "ok", end: { kind: "interrupted" }, durationMs: 2000 });
  });
});
