// CA-03 P5, CA-15 P5, SW-08 P3: Add › Check, the Check progression: five questions, then the review; no rate or percentage.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddCheckDialog, CHECK_DIALOG_COPY, type AddCheckDialogProps } from "./AddCheckDialog";
import { openOptional } from "./optionalKit";
import { next, openQuestion, questionTitle } from "./progressionKit";

let phone = false;
beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && /max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(cleanup);

const CHOICES = [
  { value: "p1", label: "Step 1 · Plan the router" },
  { value: "p2", label: "Step 2 · Build the router" },
  { value: "session:s2", label: "Session 2 · Claude Code" },
];

function open(over: Partial<AddCheckDialogProps> = {}) {
  const props: AddCheckDialogProps = { open: true, onOpenChange: vi.fn(), onAdd: vi.fn(), ...over };
  render(<AddCheckDialog {...props} />);
  return props;
}

const type = (label: string, value: string) => fireEvent.change(screen.getAllByLabelText(label).filter((el) => /^(INPUT|TEXTAREA)$/.test(el.tagName)).at(-1) as HTMLElement, { target: { value } });
const nextButton = () => screen.getByTestId("progression-next") as HTMLButtonElement;
const save = () => fireEvent.click(screen.getByTestId("progression-save"));

/** Question 1 and question 3 answered, then on to the review. */
function fill() {
  type("Test description", " Places a test order ");
  type("Pass criteria", "The total shows £9.00");
  next();
  next();
  type("Passed", "14");
  type("Total", "14");
  next();
  next();
  next();
}

describe("Add › Check, the Check progression (SW-08 P3)", () => {
  it("asks five questions, one a screen", () => {
    open();
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a check · Question 1 of 5");
    const titles = [questionTitle()];
    type("Test description", "Places a test order");
    type("Pass criteria", "The total shows £9.00");
    for (let i = 0; i < 4; i += 1) {
      next();
      if (questionTitle() === "What happened?") {
        type("Passed", "3");
        type("Total", "4");
      }
      titles.push(questionTitle());
    }
    expect(titles).toEqual(["What did it test?", "How was it tested?", "What happened?", "Where can it be seen?", "Which model and version?"]);
    next();
    expect(screen.getAllByTestId("review-row")).toHaveLength(5);
  });

  it("the test description and pass criteria, then passed and total (or test cases), are required: Next waits", () => {
    open();
    expect(nextButton().disabled).toBe(true);
    type("Test description", "Places a test order");
    expect(nextButton().disabled).toBe(true);
    type("Pass criteria", "The total shows £9.00");
    expect(nextButton().disabled).toBe(false);
    next();
    next();
    expect(questionTitle()).toBe("What happened?");
    expect(nextButton().disabled).toBe(true);
    type("Passed", "14");
    type("Total", "14");
    expect(nextButton().disabled).toBe(false);
  });

  it("draws passed and total side by side as '38 of 40', with no rate, percentage or bar in either place", () => {
    open({ start: "happened" });
    type("Passed", "38");
    type("Total", "40");
    const block = screen.getByTestId("check-runs");
    expect(within(block).getByText("of")).toBeTruthy();
    expect(screen.queryByTestId("check-rate")).toBeNull();
    expect(screen.queryByTestId("check-bar")).toBeNull();
    expect(document.body.textContent).not.toMatch(/%|pass rate/i);

    next();
    next();
    next();
    expect(screen.getAllByTestId("review-row")[2].textContent).toContain("38 of 40");
    expect(document.body.textContent).not.toMatch(/\d%|pass rate/i);
  });

  it("asks what it tested from the build's pieces and sessions, and opens on the step a new check tests", () => {
    const props = open({ testsChoices: CHOICES, testsFirst: "p2" });
    expect(screen.getByRole("button", { name: /What it tested/ }).textContent).toContain("Step 2 · Build the router");
    fill();
    expect(screen.getAllByTestId("review-row")[0].textContent).toContain("Step 2 · Build the router");
    save();
    expect(props.onAdd).toHaveBeenCalledWith(expect.objectContaining({ tests: "p2" }));
  });

  it("hands over today's payload for today's answers, trimmed, with nothing new when nothing new was said", () => {
    const props = open();
    type("Test description", " Places a test order ");
    type("Pass criteria", "The total shows £9.00");
    next();
    next();
    type("Passed", "14");
    type("Total", "14");
    type("Date tested", "2026-10-12");
    next();
    next();
    next();
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ tested: "Places a test order", passing: "The total shows £9.00", onFail: null, passed: 14, total: 14, runAt: "2026-10-12" });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("test cases stand in for passed and total, which are then worked out from them", () => {
    const props = open();
    type("Test description", "Places a test order");
    type("Pass criteria", "The total shows £9.00");
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Add a test case" }));
    fireEvent.change(screen.getByLabelText("In of case 1"), { target: { value: "2 loaves" } });
    fireEvent.change(screen.getByLabelText("Expected of case 1"), { target: { value: "£9.00" } });
    expect((screen.getByLabelText("Passed") as HTMLInputElement).value).toBe("1");
    expect((screen.getByLabelText("Total") as HTMLInputElement).value).toBe("1");
    expect(screen.getByText(CHECK_DIALOG_COPY.fromCases)).toBeTruthy();
    next();
    next();
    next();
    save();
    expect((props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0].cases).toEqual([{ input: "2 loaves", expected: "£9.00", actual: "", passed: true }]);
  });

  it("keeps failure notes, method, reviewer, scoring, model tested and where to see it for the writer", () => {
    const props = open();
    type("Test description", "Places a test order");
    type("Pass criteria", "The total shows £9.00");
    next();
    fireEvent.click(screen.getByRole("radio", { name: "Peer review" }));
    fireEvent.click(screen.getByRole("radio", { name: "Client" }));
    expect(screen.queryByLabelText("Target")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Metric against a target" }));
    type("Target", "95% correct");
    next();
    type("Passed", "14");
    type("Total", "14");
    type("Failure notes", " It showed £8.99. ");
    next();
    expect(screen.getByText(CHECK_DIALOG_COPY.evidenceLine)).toBeTruthy();
    type("Output URL", "example.com/results");
    next();
    type("Version", "2026-09-30");
    next();
    save();
    expect(props.onAdd).toHaveBeenCalledWith({
      tested: "Places a test order",
      passing: "The total shows £9.00",
      onFail: "It showed £8.99.",
      passed: 14,
      total: 14,
      runAt: null,
      method: "review",
      reviewer: "client",
      scoring: { how: "metric", target: "95% correct" },
      modelTested: { model: "", version: "2026-09-30" },
      evidence: { url: "example.com/results" },
      evidenceDraft: expect.objectContaining({ kind: "", url: "example.com/results" }),
    });
  });

  it("never shows the word evidence, nor run, on any screen", () => {
    open({ testsChoices: CHOICES });
    const seen: string[] = [];
    type("Test description", "x");
    type("Pass criteria", "y");
    for (let i = 0; i < 5; i += 1) {
      seen.push(screen.getByRole("dialog").textContent ?? "");
      if (questionTitle() === "What happened?") {
        type("Passed", "1");
        type("Total", "1");
      }
      next();
    }
    seen.push(screen.getByRole("dialog").textContent ?? "");
    for (const text of seen) expect(text).not.toMatch(/\bevidence\b|\bruns?\b/i);
  });

  it("takes one file, or a URL, not both; refuses a file that holds keys, by name", () => {
    const props = open();
    fill();
    openQuestion("Where can it be seen?");
    fireEvent.change(screen.getByTestId("check-evidence-file"), { target: { files: [new File(["x"], ".env", { type: "" })] } });
    expect(screen.getByRole("alert").textContent).toContain("can hold keys or passwords");
    const file = new File(["x"], "results.csv", { type: "text/csv" });
    fireEvent.change(screen.getByTestId("check-evidence-file"), { target: { files: [file] } });
    expect((screen.getByLabelText("Output URL") as HTMLInputElement).disabled).toBe(true);
    next();
    save();
    expect((props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0].evidenceFile).toBe(file);
    expect((props.onAdd as ReturnType<typeof vi.fn>).mock.calls[0][0].evidence).toBeUndefined();
  });

  it("says why it refuses, in plain words, and adds nothing", () => {
    const props = open();
    fill();
    openQuestion("What happened?");
    type("Passed", "15");
    expect(screen.getByRole("alert").textContent).toBe("Passed: no more than total");
    type("Passed", "14");
    type("Date tested", "2026-13-01");
    expect(screen.getByRole("alert").textContent).toBe("Format: 2026-10-12");
    next();
    save();
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it("takes only digits in the counts", () => {
    open({ start: "happened" });
    type("Passed", "1a4");
    expect((screen.getByLabelText("Passed") as HTMLInputElement).value).toBe("14");
  });

  it("keeps the comparison and eval harness fields under More detail on the review", () => {
    open({ start: "review" });
    openOptional();
    expect(screen.getByText("Test set")).toBeTruthy();
    expect(screen.getByText("CI gate")).toBeTruthy();
  });

  it("an old check opens on its review with every answer filled", () => {
    open({
      edit: { title: "Check 6", onSave: vi.fn() },
      testsChoices: CHOICES,
      seed: { tested: "Places a test order", passing: "£9.00", failed: "", passed: 38, total: 40, runAt: "2026-10-12", cases: [], method: "manual", reviewer: null, scoring: null, target: "", model: "", version: "", evidence: { kind: "", url: "", mediaId: null, name: null } as never, tests: "p1" },
    });
    expect(questionTitle()).toBe("Review");
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent);
    expect(rows[0]).toContain("Step 1 · Plan the router · Places a test order");
    expect(rows[2]).toContain("38 of 40 · 2026-10-12");
  });

  it("is the step sheet on a phone", () => {
    phone = true;
    open();
    expect(screen.getByTestId("add-check-dialog").getAttribute("data-motion")).toBe("sheet");
  });
});
