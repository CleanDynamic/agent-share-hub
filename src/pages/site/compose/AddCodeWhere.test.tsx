import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { codeChoices, type CodePlace } from "@/lib/build/codePlaces";

import { AddCodeDialog, CODE_DIALOG_COPY, type AddCodeInput } from "./AddCodeDialog";
import { AddCodeWhereDialog } from "./AddCodeWhereDialog";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const steps = [{ id: "p", number: "3", kind: "prompt" }];

describe("WD-12 Where does it go?", () => {
  it("shows four choices with their lines and continues with the chosen place", () => {
    const onContinue = vi.fn();
    render(<AddCodeWhereDialog open onOpenChange={vi.fn()} choices={codeChoices(steps, "p", null, () => ({ sent: "3.2", made: "3.3" }))} onContinue={onContinue} />);
    expect(screen.getByText("Where does it go?")).toBeTruthy();
    expect(screen.getAllByTestId("choice-row")).toHaveLength(4);
    expect(screen.getByText("Code sent alongside the prompt. It becomes 3.2.")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Came back from Step 3/));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect((onContinue.mock.calls[0][0] as CodePlace).role).toBe("made");
  });
  it("offers two choices with no prompt to send with", () => {
    render(<AddCodeWhereDialog open onOpenChange={vi.fn()} choices={codeChoices([], null, null, () => ({ sent: "", made: "" }))} onContinue={vi.fn()} />);
    expect(screen.getAllByTestId("choice-row")).toHaveLength(2);
  });
});

describe("WD-12 the code prompt window", () => {
  const place: CodePlace = { role: "prompt", stepId: null, stepNumber: null };
  const open = () => {
    const onAdd = vi.fn<(input: AddCodeInput) => void>();
    render(<AddCodeDialog open onOpenChange={vi.fn()} onAdd={onAdd} place={place} nextNumber="4" />);
    return onAdd;
  };
  it("says the scan's result and never that the code is safe", () => {
    open();
    expect(screen.getByTestId("code-scan").textContent).toBe(CODE_DIALOG_COPY.scanClear);
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: `const KEY = "${"sk-" + "ant-abcdefghijklmnopqrstuvwxyz"}"` } });
    expect(screen.getByTestId("code-scan").textContent).toMatch(/This looks like/);
    expect(document.body.textContent).not.toMatch(/safe to publish/i);
  });
  it("needs what is being shared, and saves the scope with the code", () => {
    const onAdd = open();
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "const a = 1;" } });
    expect((screen.getByRole("button", { name: "Add" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Part of a file" }));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd.mock.calls[0][0].extras).toMatchObject({ scope: "part" });
    expect(onAdd.mock.calls[0][0].place?.role).toBe("prompt");
  });
  it("Not shared saves with no code and needs a purpose", () => {
    const onAdd = open();
    fireEvent.click(screen.getByRole("button", { name: CODE_DIALOG_COPY.notShared }));
    expect(screen.getByText(CODE_DIALOG_COPY.whyNotLine)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Add" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(CODE_DIALOG_COPY.purpose), { target: { value: "Fixes the search" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const input = onAdd.mock.calls[0][0];
    expect(input.steps[0].source).toBe("");
    expect(input.extras).toMatchObject({ shared: "none", purpose: "Fixes the search" });
  });
});
