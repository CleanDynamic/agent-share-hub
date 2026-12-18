// UI-P94 — the full prompt window in the refined look (`refined/{dusk,noon}/prompt-window.html`), rendered with the
// dev fixture under `?look=refined`: the same names, keys and handlers as the current look, then what the board draws.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { untitledName } from "@/lib/build/graph";

import { FullPromptWindow, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const list = sandboxListProps("bakery");

function open(openId: string, over: Partial<FullPromptWindowProps> = {}) {
  const props: FullPromptWindowProps = {
    steps: list.steps,
    names: list.names,
    openId,
    mode: "maker",
    onTitle: vi.fn(),
    onNavigate: vi.fn(),
    onClose: vi.fn(),
    ...over,
  };
  render(
    <MemoryRouter initialEntries={["/dev/kit/pages/sandbox"]}>
      <FullPromptWindow {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe("the refined window does what the window does", () => {
  it("moves with ← and →, but not from the title field", () => {
    const props = open("p3");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowRight" });
    expect(props.onNavigate).toHaveBeenLastCalledWith("p4");
    fireEvent.keyDown(screen.getByLabelText("Title"), { key: "ArrowLeft" });
    expect(props.onNavigate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /^Previous step/ }));
    expect(props.onNavigate).toHaveBeenLastCalledWith("p2");
  });

  it("saves the title on Enter and on blur", () => {
    const props = open("p3");
    const field = screen.getByLabelText("Title");
    fireEvent.change(field, { target: { value: "Mobile fixes" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(props.onTitle).toHaveBeenLastCalledWith("p3", "Mobile fixes");
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);
    expect(props.onTitle).toHaveBeenLastCalledWith("p3", "");
  });

  it("heads itself, puts focus on the text, lists the uses, and closes with Done and Close", async () => {
    const props = open("p3");
    expect(screen.getByRole("dialog", { name: "Fix the mobile layout" })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("full-prompt-text")));
    expect(screen.getByText("19 words")).toBeTruthy();
    expect(within(screen.getByTestId("edge-inputs")).getByText(untitledName(list.steps.find((step) => step.id === "p2")!))).toBeTruthy();
    expect(within(screen.getByTestId("edge-inputs")).getByText("2 · Prompt")).toBeTruthy();
    fireEvent.click(screen.getByTestId("prompt-close"));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("copies the text and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    open("p3");
    fireEvent.click(screen.getByRole("button", { name: /^Copy the prompt of Step/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("The menu grid overflows")));
  });

  it("is a heading for a reader, with Before you send it", () => {
    open("p3", { mode: "reader", onTitle: undefined });
    expect(screen.queryByLabelText("Title")).toBeNull();
    expect(screen.getByRole("heading", { name: "Fix the mobile layout" })).toBeTruthy();
    expect(screen.getByText("Paste before you send it")).toBeTruthy();
  });
});

describe("the refined window as the board draws it", () => {
  it("is the frame recipe (CA-15b): 440 wide, radius 12, overflow hidden, the header padded 20 20 18", () => {
    open("p3");
    const dialog = screen.getByTestId("full-prompt-window");
    expect(dialog.style.width).toBe("440px");
    expect(dialog.style.borderRadius).toBe("var(--r-window)"); // S31
    expect(dialog.style.overflow).toBe("hidden");
    // F38: pinned at 48 from the top, with the same room under it.
    expect(dialog.style.maxHeight).toBe("calc(100dvh - 96px)");
  });

  it("heads with the eyebrow, the title, and round 32 Previous, Next and Close (WD-01)", () => {
    open("p3");
    const line = screen.getByTestId("full-prompt-eyebrow");
    expect(line.style.fontSize).toBe("13px");
    for (const name of [/^Previous step/, /^Next step/, "Close"]) {
      const button = screen.getByRole("button", { name });
      expect(button.style.width).toBe("32px"); // WD-01: size.control
      expect(button.style.height).toBe("32px");
    }
    expect(screen.getByRole("button", { name: "Rename prompt" })).toBeTruthy();
  });

  it("puts the title in a field and the text in a 5-row area at 15/20 with no fade (Synth 06: text boxes are 15)", () => {
    open("p3");
    const title = screen.getByLabelText("Title");
    expect(title.style.fontSize).toBe("20px"); // WD-01: the title field is the title's size
    const text = screen.getByTestId("full-prompt-text");
    expect(text.style.height).toBe("auto"); // WD-03: as tall as its text
    expect(text.style.fontSize).toBe("15px");
    expect(text.style.lineHeight).toBe("20px");
    expect(screen.queryByTestId("full-prompt-fade")).toBeNull();
  });

  it("draws Copy as a small secondary 28 with no icon, and Done unfilled, 32 high", () => {
    open("p3");
    const copy = screen.getByRole("button", { name: /^Copy the prompt of Step/ });
    expect(copy.getAttribute("data-variant")).toBe("secondary");
    expect(copy.style.height).toBe("32px"); // S2
    expect(copy.querySelector("svg")).toBeNull();
    const done = screen.getByTestId("prompt-close");
    expect(done.textContent).toBe("Done");
    expect(done.getAttribute("data-variant")).toBe("secondary");
    expect(done.style.height).toBe("32px");
    // WD-01 (Decision 4): only Add is filled, and this window adds nothing.
    expect(within(screen.getByRole("dialog")).getAllByRole("button").filter((button) => button.getAttribute("data-variant") === "primary")).toHaveLength(0);
  });
});
