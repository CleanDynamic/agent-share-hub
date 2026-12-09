// SW-06: test helpers for a progression window (`ProgressionWindow`): one question per screen, then the review.

import { fireEvent, screen, within } from "@testing-library/react";

const dialog = (): HTMLElement => screen.getByRole("dialog");

/** Open a question from the review by its Edit ("Edit: What was it for?"). */
export function openQuestion(title: string): void {
  fireEvent.click(within(dialog()).getByRole("button", { name: `Edit: ${title}` }));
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
