// The Add step tile menu's choice budgets, counted in the rendered menu (UX-02 P6), as solvers.budget.test.tsx counts its page
// ⟦hicks-law › Enforcing It in the Code⟧. With every entry live: Prompt first, at most 7 group heads, at most 5 entries in any group.

import { cleanup, fireEvent, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { everyEntry, openAddMenu } from "./addMenuTestSupport";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("UX-02 P6 · the Add step tile menu's budgets", () => {
  it("puts Prompt first", () => {
    const menu = openAddMenu(everyEntry());
    expect(within(menu).getAllByRole("menuitem")[0].textContent).toMatch(/^Prompt/);
  });

  it("TR-10: shows the five steps, the seven pieces, then More types and From Library", () => {
    const menu = openAddMenu(everyEntry());
    const names = (id: string) => within(within(menu).getByTestId(id)).getAllByRole("menuitem").map((item) => item.firstChild?.textContent);
    expect(names("add-steps")).toEqual(["Prompt", "Manual step", "Code prompt", "Check", "Approval"]);
    expect(within(menu).getByRole("group", { name: "Inside Step 5" })).toBe(within(menu).getByTestId("add-inside"));
    expect(names("add-inside")).toEqual(["Text", "File", "Code", "Command", "Workflow", "Dataset", "Repository"]);
    expect(within(menu).getAllByRole("menuitem").slice(12).map((item) => item.firstChild?.textContent)).toEqual(["More types", "From Library"]);
  });

  it("TR-10: leaves Text and Command out until their types are live, and every piece kind that needs a step out with none", () => {
    const menu = openAddMenu({ ...everyEntry(), textAvailable: false, commandAvailable: false });
    expect(within(menu).queryByRole("menuitem", { name: /^(Text|Command)/ })).toBeNull();
    cleanup();
    const none = openAddMenu({ ...everyEntry(), insideOf: () => null });
    expect(within(none).queryByTestId("add-inside")).toBeNull();
    fireEvent.click(within(none).getByTestId("add-more-types"));
    expect(within(none).queryByRole("menuitem", { name: /^(Text|Command|Workflow)/ })).toBeNull();
    expect(within(none).getByRole("menuitem", { name: /^File/ })).toBeTruthy();
  });

  it("TR-10: says why a step cannot take a piece, and does not add it", () => {
    const onAddInside = vi.fn();
    const menu = openAddMenu({ ...everyEntry(), onAddInside, insideOf: () => ({ id: "p5", number: "5", refuses: { dataset: "A check holds no dataset." } }) });
    const row = within(menu).getByRole("menuitem", { name: /^Dataset/ });
    expect(row.textContent).toContain("A check holds no dataset.");
    expect(row.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(within(menu).getByRole("menuitem", { name: /^Text/ }));
    expect(onAddInside).toHaveBeenCalledWith("text", expect.objectContaining({ id: "p5" }));
  });

  it("has at most 7 group heads and at most 5 entries in any group, once More types is opened", () => {
    const menu = openAddMenu(everyEntry());
    fireEvent.click(within(menu).getByTestId("add-more-types"));
    expect(within(menu).getAllByTestId("add-group-head").length).toBeLessThanOrEqual(7);
    for (const group of within(menu).getAllByTestId("add-group")) expect(within(group).getAllByRole("menuitem").length).toBeLessThanOrEqual(5);
  });
});
