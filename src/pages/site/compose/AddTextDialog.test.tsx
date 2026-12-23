import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { textFactsOf, type TextInput } from "@/lib/build/textFacts";
import { AddTextDialog, TEXT_DIALOG_COPY, type AddTextDialogProps } from "./AddTextDialog";
import { PASTED_PART_COPY } from "./PastedPartField";

beforeEach(() => void vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LIST = "Do these.\n1. Write the schema\n2. Add a migration\n3. Move the commands\n4. Name the file";
const open = (over: Partial<AddTextDialogProps> = {}) => {
  const onAdd = vi.fn<(input: TextInput) => void>();
  render(<AddTextDialog open onOpenChange={() => undefined} onAdd={onAdd} plans={[]} {...over} />);
  return onAdd;
};
const paste = (text: string) => fireEvent.change(screen.getByLabelText(TEXT_DIALOG_COPY.text), { target: { value: text } });
const tick = (label: string) => fireEvent.click(screen.getByLabelText(label));
const submit = (name = "Add") => fireEvent.click(screen.getByRole("button", { name }));

describe("Text, by hand (TR-06 Part 5)", () => {
  it("needs words, and says so by the field's own name", () => {
    open();
    expect(screen.getByTestId("modal-status").textContent).toBe("Required: Text");
  });

  it("a pasted numbered list ticked as a plan is four items with no states", () => {
    const onAdd = open();
    paste(LIST);
    tick(TEXT_DIALOG_COPY.tick);
    expect(within(screen.getByTestId("text-items")).getAllByRole("listitem")).toHaveLength(4);
    submit();
    expect(onAdd).toHaveBeenCalledWith({ heading: null, text: "Do these.", part: null, plan: { revisionOf: null, items: ["Write the schema", "Add a migration", "Move the commands", "Name the file"].map((text) => ({ text, state: null })) } });
  });

  it("the split can be put right: a line taken off goes back to the words, an item can be reworded and added", () => {
    const onAdd = open();
    paste(LIST);
    tick(TEXT_DIALOG_COPY.tick);
    fireEvent.click(screen.getByRole("button", { name: TEXT_DIALOG_COPY.remove(4) }));
    fireEvent.change(screen.getByLabelText("Item 1"), { target: { value: "Write one schema" } });
    fireEvent.click(screen.getByRole("button", { name: TEXT_DIALOG_COPY.add }));
    fireEvent.change(screen.getByLabelText("Item 4"), { target: { value: "Try it" } });
    fireEvent.change(screen.getByLabelText("State of item 4"), { target: { value: "not started" } });
    submit();
    const [sent] = onAdd.mock.calls[0];
    expect(sent.text).toBe("Do these.\n4. Name the file");
    expect(sent.plan?.items.map((item) => [item.text, item.state])).toEqual([["Write one schema", null], ["Add a migration", null], ["Move the commands", null], ["Try it", "not started"]]);
  });

  it("only part of it is said with no count, and the count can be given", () => {
    const onAdd = open();
    paste("Half of it");
    tick(PASTED_PART_COPY.tick);
    submit();
    expect(onAdd.mock.calls[0][0].part).toEqual({ lines: null });
    fireEvent.change(screen.getByLabelText(PASTED_PART_COPY.lines), { target: { value: "40" } });
    submit();
    expect(onAdd.mock.calls[1][0].part).toEqual({ lines: 40 });
  });

  it("is never drawn as HTML", () => {
    open();
    paste("<script>alert(1)</script>\n- <img src=x onerror=alert(1)>");
    tick(TEXT_DIALOG_COPY.tick);
    expect(document.querySelector("[role=dialog] script, [role=dialog] img")).toBeNull();
    expect((screen.getByLabelText("Item 1") as HTMLInputElement).value).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("a plan that is there (Part 4)", () => {
  const current = textFactsOf({ variant: "plan", heading: "The plan", text: "In order.", plan: { kind: "task_list", items: [{ text: "One", recorded_state: "completed" }], states_from: "Claude Code's to-do list" } });
  it("changes its words and items, and only shows a state its source recorded", () => {
    const onSave = vi.fn();
    open({ current, edit: { id: "a", title: "The plan", onSave } });
    expect(screen.queryByLabelText(TEXT_DIALOG_COPY.tick)).toBeNull();
    expect(screen.queryByLabelText("State of item 1")).toBeNull();
    expect(screen.getByTestId("text-items").textContent).toContain("completed, as recorded");
    fireEvent.change(screen.getByLabelText("Item 1"), { target: { value: "One thing" } });
    submit("Save");
    expect(onSave).toHaveBeenCalledWith({ heading: "The plan", text: "In order.", part: null, plan: { items: [{ text: "One thing", state: "completed" }], revisionOf: null } });
  });
});
