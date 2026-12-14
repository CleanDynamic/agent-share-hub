// WD-01: one shell for every step window. Each frame (ModalShell, ProgressionWindow, FullPromptWindow, PartWindow) draws the
// same header (eyebrow, title at 20/500, place line), section heads at 17/500, no Cancel, at most one filled button, and a
// previous square that is dimmed at the first step and says why.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { WD_IDS, WD_NAMES, wdBuild } from "@/dev/fixtures/wd";
import { textStep } from "@/lib/theme/type";
import { AddToolDialog } from "@/pages/site/compose/AddToolDialog";
import { WINDOW_COPY } from "@/pages/site/compose/modalRecipes";

import { WdWindow } from "./WdDemo";

/** A desktop window: every `min-width` query holds, no `max-width` one does. */
beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: !/max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const wrap = (node: React.ReactNode) =>
  render(
    <ThemeProvider>
      <MemoryRouter>{node}</MemoryRouter>
    </ThemeProvider>,
  );

/** One state per frame, and the window's title as it reads. */
const FRAMES = [
  { frame: "ModalShell (editing)", state: "dataset-builder", title: "tickets.csv" },
  { frame: "ModalShell (adding)", state: "dataset-new", title: "Add a dataset" },
  { frame: "ProgressionWindow", state: "tool-builder", title: null },
  { frame: "FullPromptWindow (reader)", state: "prompt-reader", title: "Plan the ticket router" },
  { frame: "FullPromptWindow (builder)", state: "prompt-builder", title: null },
  { frame: "PartWindow", state: "check-reader", title: "Routing accuracy" },
] as const;

const px = (value: string | number) => `${value}px`;

describe("WD-01: the header", () => {
  it.each(FRAMES)("$frame: the title is 20/500", ({ state, title }) => {
    wrap(<WdWindow state={state} />);
    const dialog = screen.getByRole("dialog");
    const header = within(dialog).getAllByTestId(/^modal-header$/)[0] ?? dialog;
    // The title is the dialog's name; a builder's prompt title is a field at the same size.
    const heading = title ? within(dialog).getAllByText(title).find((node) => node.style.fontSize === px(textStep.title)) : (within(header).queryByTestId("prompt-title-field") ?? within(dialog).getByTestId("progression-title"));
    expect(heading, "the title").toBeTruthy();
    expect((heading as HTMLElement).style.fontSize).toBe(px(textStep.title));
    expect((heading as HTMLElement).style.fontWeight).toBe("500");
  });

  it.each(FRAMES)("$frame: every section head is 17/500", ({ state }) => {
    wrap(<WdWindow state={state} />);
    const heads = Array.from(screen.getByRole("dialog").querySelectorAll<HTMLElement>("[data-section-head]"));
    for (const head of heads) {
      expect(head.style.fontSize, head.textContent ?? "").toBe(px(textStep.section));
      expect(head.style.fontWeight).toBe("500");
    }
  });

  it("the windows that have them draw at least one section head", () => {
    for (const state of ["prompt-reader", "check-reader"]) {
      wrap(<WdWindow state={state} />);
      expect(screen.getByRole("dialog").querySelectorAll("[data-section-head]").length, state).toBeGreaterThan(0);
      cleanup();
    }
  });

  it("says the number and kind on line 1 and the session on line 3", () => {
    wrap(<WdWindow state="dataset-builder" />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByTestId("modal-eyebrow").textContent).toBe("1.2 · Dataset · Part of Step 1");
    expect(within(dialog).getByTestId("modal-place").textContent).toMatch(/^Session 1 · Claude Code · .* · Step 1 of \d+$/);
  });
});

describe("WD-01: the footer", () => {
  it.each([...FRAMES, { frame: "PartWindow (session)", state: "session-reader", title: null }])("$frame: no Cancel, and at most one filled button", ({ state }) => {
    wrap(<WdWindow state={state} />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: /^cancel$/i })).toBeNull();
    expect(dialog.querySelectorAll('[data-variant="primary"]').length).toBeLessThanOrEqual(1);
  });

  it("a progression's first question has no Back and no Cancel: Escape and the close square close it", () => {
    wrap(<AddToolDialog open onOpenChange={() => undefined} onAdd={() => undefined} />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByTestId("progression-back")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: /^cancel$/i })).toBeNull();
    expect(within(dialog).getByRole("button", { name: /^Close/ })).toBeTruthy();
  });

  it("only a window that adds has a filled button", () => {
    wrap(<WdWindow state="dataset-builder" />);
    expect(screen.getByRole("dialog").querySelectorAll('[data-variant="primary"]').length).toBe(0);
    cleanup();
    wrap(<WdWindow state="dataset-new" />);
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Add" }).getAttribute("data-variant")).toBe("primary");
  });

  it("a reader window is 440 wide", () => {
    wrap(<WdWindow state="check-reader" />);
    expect(screen.getByTestId("part-window").style.width).toBe("440px");
  });
});

describe("WD-01: previous and next", () => {
  it("at the first step, previous is dimmed, says why and does nothing; next goes on", () => {
    const { steps, groups } = wdBuild();
    const onNavigate = vi.fn();
    wrap(<FullPromptWindow steps={steps} groups={groups} names={WD_NAMES} openId={WD_IDS.prompt} mode="reader" onClose={() => undefined} onNavigate={onNavigate} />);
    const previous = screen.getByTestId("window-previous");
    expect(previous.getAttribute("aria-label")).toBe(WINDOW_COPY.noEarlier);
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect(previous.hasAttribute("data-dimmed")).toBe(true);
    fireEvent.click(previous);
    expect(onNavigate).not.toHaveBeenCalled();
    const next = screen.getByTestId("window-next");
    expect(next.getAttribute("aria-label")).toMatch(/^Next step: /);
    fireEvent.click(next);
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("a reader window of a step has both arrows; the first step's previous says why", () => {
    wrap(<WdWindow state="check-reader" />);
    expect(screen.getByTestId("window-previous").getAttribute("aria-label")).toMatch(/^Previous step: /);
    expect(screen.getByTestId("window-next")).toBeTruthy();
  });

  it("an adding window has no arrows", () => {
    wrap(<WdWindow state="dataset-new" />);
    expect(screen.queryByTestId("window-previous")).toBeNull();
    expect(screen.queryByTestId("window-next")).toBeNull();
  });
});
