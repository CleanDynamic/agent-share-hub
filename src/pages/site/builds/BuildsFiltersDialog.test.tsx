// BF-06 P1 (A1), CL-08 P1: the Filters window. The claims: it draws nothing closed; open, it is a dialog named Filters with its
// three lines, what it is given and its footer; Escape and Close each ask to close; it is the step windows' 440 wide.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { MODAL_WIDTH, windowPlacement } from "@/pages/site/compose/modalRecipes";

import { BuildsFiltersDialog } from "./BuildsFiltersDialog";

function draw(open: boolean, onOpenChange = vi.fn()) {
  render(
    <BuildsFiltersDialog open={open} onOpenChange={onOpenChange} eyebrow="Builds · 120" place="6 on" footer={<p>The footer</p>}>
      <p>The filters</p>
    </BuildsFiltersDialog>,
  );
  return onOpenChange;
}

describe("BuildsFiltersDialog", () => {
  it("closed: nothing is drawn", () => {
    draw(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("The filters")).toBeNull();
  });

  it("open: a dialog named Filters holds its three lines, its children and its footer", () => {
    draw(true);
    const text = screen.getByRole("dialog", { name: "Filters" }).textContent;
    for (const words of ["Builds · 120", "6 on", "The filters", "The footer"]) expect(text).toContain(words);
  });

  it("Escape and Close each call onOpenChange(false)", () => {
    for (const close of [() => fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" }), () => fireEvent.click(screen.getByRole("button", { name: "Close" }))]) {
      const onOpenChange = draw(true);
      close();
      expect(onOpenChange).toHaveBeenCalledWith(false);
      cleanup();
    }
  });

  // jsdom drops `min()` from an inline style, so the width is read from the markup React writes.
  it("is 440 wide", () => {
    expect(MODAL_WIDTH.standard).toBe(440);
    expect(renderToStaticMarkup(<div style={windowPlacement(MODAL_WIDTH.standard)} />)).toContain("440px");
  });
});
