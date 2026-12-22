import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { untitledName } from "@/lib/build/graph";

import type { SessionGroup } from "@/lib/build/graph";

import { FullPromptWindow, neighbours, windowPrompts, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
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
  render(<FullPromptWindow {...props} />);
  return props;
}

describe("moving between prompts", () => {
  it("has no previous at the first prompt and no next at the last", () => {
    const prompts = windowPrompts(list.steps);
    const first = prompts[0].id;
    const last = prompts[prompts.length - 1].id;
    expect(neighbours(prompts, first).previous).toBeNull();
    expect(neighbours(prompts, first).next).not.toBeNull();
    expect(neighbours(prompts, last).next).toBeNull();
    expect(neighbours(prompts, "nope")).toEqual({ previous: null, next: null });
  });

  it("← and → go to the neighbours, and do nothing at either end", () => {
    const props = open("p3");
    const dialog = screen.getByRole("dialog");
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(props.onNavigate).toHaveBeenLastCalledWith("p4");
    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    expect(props.onNavigate).toHaveBeenLastCalledWith("p2");
  });

  // F35: both arrows are always drawn, in the same place. WD-01 (audit A-05): the one with no neighbour is dimmed and says why.
  it("dims the previous button at the first prompt, and the arrows do nothing there", () => {
    const props = open("p1");
    const previous = screen.getByRole("button", { name: "No earlier step" });
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("button", { name: /^Next step/ }).getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(previous);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowLeft" });
    expect(props.onNavigate).not.toHaveBeenCalled();
  });

  it("dims the next button at the last prompt, and neither arrow moves between prompts", () => {
    const prompts = windowPrompts(list.steps);
    open(prompts[prompts.length - 1].id);
    expect(screen.getByRole("button", { name: "No later step" }).getAttribute("aria-disabled")).toBe("true");
    const previous = screen.getByRole("button", { name: /^Previous step/ });
    expect(previous.getAttribute("aria-disabled")).toBeNull();
    const icons = Array.from(previous.parentElement?.children ?? []);
    expect(icons.map((icon) => icon.getAttribute("aria-label")?.split(":")[0])).toEqual(["Previous step", "No later step", "Close"]);
    cleanup();
    open("p1");
    const again = Array.from(screen.getByRole("button", { name: "No earlier step" }).parentElement?.children ?? []);
    expect(again.map((icon) => icon.getAttribute("aria-label")?.split(":")[0])).toEqual(["No earlier step", "Next step", "Close"]);
  });

  it("does not move while the title field has focus", () => {
    const props = open("p3");
    fireEvent.keyDown(screen.getByLabelText("Title"), { key: "ArrowRight" });
    expect(props.onNavigate).not.toHaveBeenCalled();
  });
});

describe("the title", () => {
  it("saves on Enter and on blur", () => {
    const props = open("p3");
    const field = screen.getByLabelText("Title");
    fireEvent.change(field, { target: { value: "Mobile fixes" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(props.onTitle).toHaveBeenLastCalledWith("p3", "Mobile fixes");
    fireEvent.change(field, { target: { value: "Mobile fixes 2" } });
    fireEvent.blur(field);
    expect(props.onTitle).toHaveBeenLastCalledWith("p3", "Mobile fixes 2");
  });

  it("saves an empty title as the default (an empty string, which the page turns back into the default)", () => {
    const props = open("p3");
    const field = screen.getByLabelText("Title") as HTMLInputElement;
    expect(field.placeholder).toBe("Untitled prompt"); // F32, WD-05
    expect(screen.getByTestId("full-prompt-eyebrow").textContent).toBe("Step 3 · Prompt");
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);
    expect(props.onTitle).toHaveBeenCalledWith("p3", "");
  });

  it("says the prompt's number and kind above the field, and the field is the maker's own title at 20/500 (WD-01)", () => {
    open("p3");
    const place = screen.getByTestId("full-prompt-eyebrow");
    expect(place.textContent).toBe("Step 3 · Prompt");
    expect(place.compareDocumentPosition(screen.getByLabelText("Title")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((screen.getByLabelText("Title") as HTMLInputElement).style.fontSize).toBe("20px");
  });

  it("is a heading, with no field, for a reader", () => {
    open("p3", { mode: "reader", onTitle: undefined });
    expect(screen.queryByLabelText("Title")).toBeNull();
    expect(screen.getByRole("heading", { name: "Fix the mobile layout" })).toBeTruthy();
    expect(screen.getByText("Paste before you send it")).toBeTruthy();
  });
});

describe("the window", () => {
  it("is named for its prompt, says its number and kind on line 1, and shows the words and the uses", () => {
    open("p3");
    expect(screen.getByTestId("full-prompt-eyebrow").textContent).toBe("Step 3 · Prompt");
    // WD-01: in no session, it has no place line.
    expect(screen.queryByTestId("full-prompt-line")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Fix the mobile layout" })).toBeTruthy();
    expect(screen.getByText("19 words")).toBeTruthy();
    expect(within(screen.getByTestId("edge-inputs")).getByText(untitledName(list.steps.find((step) => step.id === "p2")!))).toBeTruthy();
    expect(within(screen.getByTestId("edge-inputs")).getByText("2 · Prompt")).toBeTruthy();
    expect(screen.getByText("menu.pdf")).toBeTruthy();
    expect(screen.queryByText("Esc Close · ← → Previous or next prompt")).toBeNull();
  });

  it("says the session, the tool, the date and the place in the session in one grey line, with no model chip and no title hint", () => {
    const group: SessionGroup = { key: "s1", kind: "import", sessionId: "s1", number: 1, tool: "Claude", model: "Sonnet 5.5", startedAt: "2026-10-07T12:00:00Z", stepNumbers: ["1", "2", "3"] };
    open("p2", { groups: [group] });
    expect(screen.getByTestId("full-prompt-line").textContent).toBe("Session 1 · Claude · 7 Oct 2026 · 2 of 3");
    expect(document.body.textContent).not.toMatch(/starts as/);
  });

  it("labels its two boxes Prompt and Response", () => {
    open("p3", { onReply: vi.fn() });
    expect(screen.getByText("Prompt")).toBeTruthy();
    expect(screen.getByLabelText("Response")).toBeTruthy();
    expect(screen.queryByText("What came back")).toBeNull();
  });

  it("puts focus on the text box", async () => {
    open("p3");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("full-prompt-text")));
  });

  it("copies the text and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    open("p3");
    fireEvent.click(screen.getByRole("button", { name: /^Copy the prompt of Step/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("The menu grid overflows")));
    await waitFor(() => expect(screen.getAllByRole("status").some((el) => el.textContent === "Copied.")).toBe(true));
  });

  it("closes with the footer's Done and the header's Close, and stays shut for an id that is not a prompt", () => {
    const props = open("p3");
    // F30 (D5): the window writes as it goes, so its one button closes it: WD-01 (Decision 4) calls it Done, unfilled.
    expect(screen.getByTestId("prompt-close").textContent).toBe("Done");
    expect(screen.getByTestId("prompt-close").getAttribute("data-variant")).toBe("secondary");
    fireEvent.click(screen.getByTestId("prompt-close"));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
    cleanup();
    open("nope");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("a prompt sent with tiles (SW-02 P4)", () => {
  it("lists them as Inputs, each opening its window, and Back and Next move between steps", async () => {
    const { groupedBuild } = await import("@/dev/fixtures/grouped");
    const { steps } = groupedBuild();
    const onGo = vi.fn();
    open("g1", { steps, mode: "reader", onGo });
    const rows = screen.getByTestId("edge-inputs").querySelectorAll('[data-testid="edge-row"]');
    expect([...rows].map((row) => row.textContent)).toEqual([expect.stringContaining("1.1"), expect.stringContaining("1.2")]);
    expect(rows[0].textContent).toContain("sent with the prompt");
    fireEvent.click(rows[0]);
    expect(onGo).toHaveBeenCalledWith("node:g2");
    // The next prompt is Step 2's, not a tile inside Step 1.
    expect(neighbours(windowPrompts(steps), "g1").next?.id).toBe("g8");
  });
});
