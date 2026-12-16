// Test helpers for the Optional section. Since WD-10 its fields are closed rows (each opens on its own press, one at a time) with Hide on
// each empty one; the CA-28 toggle row is gone, so `openOptional` has nothing to press and is kept for the tests that still call it.

import { fireEvent, screen } from "@testing-library/react";

/** CA-28's toggle row no longer exists (WD-10): the rows are already there. Presses a toggle only where a window still has one. */
export function openOptional(): void {
  for (const toggle of screen.queryAllByTestId("optional-toggle")) {
    if (toggle.getAttribute("aria-expanded") !== "true") fireEvent.click(toggle, { detail: 1 });
  }
}

/** A field's label, as it reads on screen. */
export const titleOf = (field: Element): string | null => field.querySelector("[data-testid=optional-title]")?.textContent ?? null;

/** The fields drawn now (none while every section is closed). */
export const drawnFields = (): HTMLElement[] => screen.queryAllByTestId("optional-field");

/** Every field in label order: the sections are opened first. */
export function fieldNames(): (string | null)[] {
  openOptional();
  return drawnFields().map(titleOf);
}

/** The field with this label, opening its section if it is shut (SW-10: in a list window, opening its row). */
export function fieldNamed(name: string): HTMLElement {
  openOptional();
  const found = drawnFields().find((field) => titleOf(field) === name);
  if (!found) throw new Error(`No optional field named "${name}"; there are: ${drawnFields().map(titleOf).join(", ")}`);
  return opened(found);
}

/** SW-10: a list window's closed row, opened (its fields are drawn only then); any other field as it is. */
function opened(field: HTMLElement): HTMLElement {
  const head = field.querySelector<HTMLButtonElement>(":scope > button[aria-expanded]");
  if (head && head.getAttribute("aria-expanded") !== "true") fireEvent.click(head, { detail: 1 });
  return field;
}

/** SW-10: open a list window's closed row by its label, and return it. */
export const openRow = (name: string): HTMLElement => fieldNamed(name);

/** Synth 09: a field by its label, wherever it stands: an Optional field (opening its section) or a main row of the window. */
export function placeNamed(name: string): HTMLElement {
  openOptional();
  const optional = drawnFields().find((field) => titleOf(field) === name);
  if (optional) return opened(optional);
  const row = screen.queryAllByTestId("field-row").find((field) => field.querySelector("label, span")?.textContent === name);
  if (row) return row;
  const group = screen.queryAllByRole("group", { name })[0] ?? screen.queryAllByRole("radiogroup", { name })[0];
  if (!group) throw new Error(`No field, row or group named "${name}"`);
  return group;
}
