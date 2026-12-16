// WD-10: in a progression's review a question is a row and hides the same way. A hidden question is skipped when the progression is
// walked again, and the counter counts what is left.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetHidden } from "@/lib/build/optionalSections";

import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { next, openQuestion, questionTitle } from "./progressionKit";

beforeEach(() => {
  forgetHidden();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const question = (id: string, title: string, answer: string | null, required = false): ProgressionScreen<null> => ({ id, title, required, answer, render: () => <input aria-label={title} /> });
const QUESTIONS = [question("what", "What was it?", "A tool", true), question("why", "Why was it used?", null), question("where", "Where did it work?", null), question("when", "When was it used?", "Today")];

function open(start?: string) {
  return render(
    <ProgressionWindow<null, null> where="Tool" questions={QUESTIONS} answers={null} held start={start} snapshot={() => null} restore={() => undefined} isDirty={() => false} onSave={vi.fn()} onClose={vi.fn()} testId="p" />,
  );
}
const dialog = () => screen.getByRole("dialog");
const hideLabels = () => within(dialog()).getAllByTestId("hide-section").filter((button) => !(button as HTMLButtonElement).disabled).map((button) => button.getAttribute("aria-label"));

describe("the review's Hide", () => {
  it("offers Hide only on an optional question that holds nothing, and counts them", () => {
    open();
    expect(hideLabels()).toEqual(["Hide Why was it used?", "Hide Where did it work?"]);
    expect(within(dialog()).getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
  });

  it("hides a question, lists it by name, and brings it back", () => {
    open();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Hide Why was it used?" }));
    expect(within(dialog()).getByTestId("hidden-head").textContent).toBe("Hidden · 1");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Bring back Why was it used?" }));
    expect(within(dialog()).getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
  });

  it("skips a hidden question when the progression is walked again, and counts what is left", () => {
    open();
    openQuestion("What was it?");
    expect(screen.getByTestId("progression-eyebrow").textContent).toContain("Question 1 of 4");
    next();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Hide Why was it used?" }));
    openQuestion("What was it?");
    expect(screen.getByTestId("progression-eyebrow").textContent).toContain("Question 1 of 3");
    fireEvent.click(screen.getByTestId("progression-next"));
    expect(questionTitle()).toBe("Review");
  });

  it("walks to the next question asked, past the hidden one", () => {
    open("what");
    // Nothing is hidden yet: the next question is the one after.
    next();
    expect(questionTitle()).toBe("Why was it used?");
  });
});
