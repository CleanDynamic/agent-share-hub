// UI-P90 — "Before you send it" in the refined look, from the dev fixture's step 4: the same rows, words and names as
// `BeforeYouSend`, as rows 48 high on the module's hairline.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";

import { BeforeYouSend, hasBeforeYouSend } from "./BeforeYouSend";

const steps = buildStepsFixture("list").steps;
const step4 = steps.find((entry) => entry.step.number === "4");
if (!step4) throw new Error("the list sample has a step 4");

describe("BeforeYouSend", () => {
  it("says each paste-in and attachment, and goes to the step a paste-in came from", () => {
    const onSelect = vi.fn();
    render(<BeforeYouSend entry={step4} toolOf={() => "Claude"} onSelect={onSelect} />);
    const section = screen.getByRole("region", { name: "Before you send it" });
    expect(within(section).getByRole("heading", { name: "Before you send it" })).toBeTruthy();
    const rows = within(section).getAllByTestId("before-row");
    expect(rows).toHaveLength(step4.pasteIns.length + step4.attach.length);
    for (const row of rows) expect(row.style.minHeight).toBe("48px");
    // LC-08 (R1, R3): each paste-in names its step as the List does, and nothing under it or beside it says the step again.
    for (const [i, paste] of step4.pasteIns.entries()) {
      const row = rows[i];
      expect(within(row).getByText(`Paste Step ${paste.number} · ${paste.title}`)).toBeTruthy();
      expect(row.textContent?.split(`Step ${paste.number}`).length).toBe(2);
      expect(row.textContent).not.toMatch(/gave you/);
    }
    expect(within(section).getByText("Attach CLAUDE.md")).toBeTruthy();
    expect(within(section).getByRole("link", { name: "Download CLAUDE.md" })).toBeTruthy();
    fireEvent.click(within(section).getByRole("button", { name: "Go to Step 2" }));
    expect(onSelect).toHaveBeenCalledWith(step4.pasteIns[0].stepId);
    expect(section.querySelector("svg.lucide")).toBeNull();
  });

  it("draws nothing for a step with nothing to paste or attach", () => {
    const step1 = steps.find((entry) => entry.step.number === "1");
    if (!step1) throw new Error("the list sample has a step 1");
    const { container } = render(<BeforeYouSend entry={step1} toolOf={() => null} onSelect={() => undefined} />);
    expect(container.innerHTML).toBe("");
  });

  it("LC-05 (Decision 8): in a step's window the steps to paste are Inputs' chips, so only what Inputs does not say stays: a file's Download", () => {
    expect(hasBeforeYouSend(step4, true)).toBe(step4.attach.length > 0);
    render(<BeforeYouSend entry={step4} toolOf={() => "Claude"} onSelect={() => undefined} bare inWindow />);
    expect(screen.queryByText(/^Paste Step/)).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getAllByTestId("before-row")).toHaveLength(step4.attach.length);
    expect(screen.getByRole("link", { name: "Download CLAUDE.md" })).toBeTruthy();
  });

  it("LC-05: a window whose step only has steps to paste draws no list at all, so no empty row is left", () => {
    const pasteOnly = { ...step4, attach: [] };
    expect(hasBeforeYouSend(pasteOnly, true)).toBe(false);
    const { container } = render(<BeforeYouSend entry={pasteOnly} toolOf={() => null} onSelect={() => undefined} bare inWindow />);
    expect(container.innerHTML).toBe("");
  });
});
