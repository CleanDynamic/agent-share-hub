// SW-06: test helpers for a progression window (`ProgressionWindow`): one question per screen, then the review.

import { fireEvent, screen, within } from "@testing-library/react";

const dialog = (): HTMLElement => screen.getByRole("dialog");

/** Open a question from the review by its Edit ("Edit: What was it for?"). */
export function openQuestion(title: string): void {
  // AG-04: a grouped review's missing answer has Answer in its place.
  const open = [`Edit: ${title}`, `Answer: ${title}`].map((name) => within(dialog()).queryByRole("button", { name })).find(Boolean);
  if (!open) throw new Error(`No Edit or Answer for "${title}"`);
  fireEvent.click(open);
}

/** AG-04: a question's lines in a grouped review, as text: "Name", "Order checker" and "You said" run together. */
export function reviewLines(title: string, testId: "review-row" | "aside-row" = "review-row"): string[] {
  return within(dialog())
    .queryAllByTestId(testId)
    .filter((row) => row.getAttribute("data-question") === title)
    .map((row) => row.textContent ?? "");
}

/** From a question, Next (or Review); nothing on the review. */
export function next(): void {
  const button = screen.queryByTestId("progression-next");
  if (button) fireEvent.click(button);
}

/** Back to the review from a question its Edit opened, then Save. */
export function saveProgression(): void {
  next();
  fireEvent.click(within(dialog()).getByRole("button", { name: "Save" }));
}

/** The question on screen, as the window's title reads. */
export const questionTitle = (): string => screen.getByTestId("progression-title").textContent ?? "";
