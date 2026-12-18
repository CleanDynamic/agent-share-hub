// CA-15 P2: the prompt window's Optional section: Model settings and Variables, for the maker and for a reader.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { fieldNamed, fieldNames, openRow } from "@/pages/site/compose/optionalKit";

import { FULL_PROMPT_COPY, FullPromptWindow, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TEXT = "Write a welcome email for {customer} at {shop}.";
const node = (payload: Record<string, unknown>): NodeTree =>
  ({ id: "p1", build_id: "b", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

function open(payload: Record<string, unknown>, over: Partial<FullPromptWindowProps> = {}) {
  const props: FullPromptWindowProps = { steps: buildSteps([node({ text: TEXT, ...payload })]), openId: "p1", mode: "maker", onTitle: vi.fn(), onExtras: vi.fn(), onText: vi.fn(), onClose: vi.fn(), ...over };
  render(
    <MemoryRouter>
      <FullPromptWindow {...props} />
    </MemoryRouter>,
  );
  return props;
}


function select(word: string) {
  const box = screen.getByTestId("full-prompt-text");
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    const index = (current.textContent ?? "").indexOf(word);
    if (index >= 0) {
      const range = document.createRange();
      range.setStart(current, index);
      range.setEnd(current, index + word.length);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      fireEvent.mouseUp(box);
      return;
    }
  }
  throw new Error(`not found: ${word}`);
}

describe("the prompt window's Optional section (maker)", () => {
  it("has Model settings and Variables as closed rows (SW-10); a row that holds something comes first", () => {
    open({ text: "Write a welcome email." });
    expect(screen.getByTestId("optional-count").textContent).toBe(FULL_PROMPT_COPY.moreDetails);
    expect(screen.queryByTestId("optional-toggle")).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Reasoning effort" })).toBeNull();
    expect(fieldNames()).toEqual(["Model settings", "Started by an event", "Web search, memory and project files", "Variables"]);
    expect(["Model settings", "Variables"].map((name) => openRow(name).textContent?.includes(name))).toEqual([true, true]);
    cleanup();
    open({});
    expect(screen.getByTestId("optional-count").textContent).toBe(FULL_PROMPT_COPY.moreDetails);
    expect(fieldNames()[0]).toBe("Variables");
  });

  it("saves the reasoning effort in payload.settings, leaving payload.model alone", () => {
    const props = open({ model: "Fable 5.1" });
    openRow("Model settings");
    const group = screen.getByRole("radiogroup", { name: "Reasoning effort" });
    fireEvent.click(within(group).getByRole("radio", { name: "Low" }));
    expect(props.onExtras).toHaveBeenCalledWith("p1", { settings: { model: "", effort: "low", instructions: "" } });
  });

  it("falls back to payload.model while settings.model is empty, and prefers settings.model when it is given", () => {
    // The model alone makes the row count as filled, which puts it first; with no model and no variable nothing is filled.
    open({ text: "Write a welcome email.", model: "Fable 5.1", settings: { model: "", effort: "default", instructions: "" } });
    expect(screen.getByTestId("optional-count").textContent).toBe(FULL_PROMPT_COPY.moreDetails);
    expect(fieldNames()[0]).toBe("Model settings");
    cleanup();
    open({ text: "Write a welcome email." });
    expect(screen.getByTestId("optional-count").textContent).toBe(FULL_PROMPT_COPY.moreDetails);
    cleanup();
    open({ text: "Write a welcome email.", model: "Fable 5.1", settings: { model: "Opus 5.5", effort: "high", instructions: "" } });
    const area = fieldNamed("Model settings");
    expect(within(area).getByRole("radio", { name: "High" }).getAttribute("aria-checked")).toBe("true");
  });

  it("saves the custom instructions when the box is left", () => {
    const props = open({});
    openRow("Model settings");
    const box = screen.getByLabelText("Custom instructions or project knowledge that applied");
    fireEvent.change(box, { target: { value: "  Always British spelling  " } });
    fireEvent.blur(box);
    expect(props.onExtras).toHaveBeenCalledWith("p1", { settings: { model: "", effort: "default", instructions: "Always British spelling" } });
  });

  it("lists the variables written in the prompt, and saves a description for one", () => {
    const props = open({});
    expect(screen.getByTestId("optional-count").textContent).toBe(FULL_PROMPT_COPY.moreDetails);
    openRow("Variables");
    const field = screen.getByLabelText("{customer}");
    fireEvent.change(field, { target: { value: " The customer's first name " } });
    fireEvent.blur(field);
    expect(props.onExtras).toHaveBeenCalledWith("p1", {
      variables: [
        { name: "customer", description: "The customer's first name" },
        { name: "shop", description: "" },
      ],
    });
  });

  it("wraps the selected text in braces with Mark selection as a variable", () => {
    const props = open({ text: "Write a welcome email for Ada at the bakery." });
    openRow("Variables");
    const mark = screen.getByRole("button", { name: "Mark selection as a variable" }) as HTMLButtonElement;
    expect(mark.disabled).toBe(true);
    select("Ada");
    expect(mark.disabled).toBe(false);
    fireEvent.click(mark);
    expect(props.onText).toHaveBeenCalledWith("p1", "Write a welcome email for {Ada} at the bakery.");
  });
});

describe("the prompt window's detail sections (reader, CS-04)", () => {
  const reader = { mode: "reader", onTitle: undefined, onExtras: undefined } as const;
  const FULL = {
    reply: "Built it.",
    box_titles: { Response: "What it built", "Custom instructions or project knowledge that applied": "Project rules" },
    settings: { model: "", effort: "high", instructions: "Plain words only" },
    model: "Fable 5.1",
    context: { from: "harness", from_name: "Claude Code", web_search: true, project_files: true, earlier: 3, connectors: ["Vercel", "Linear"] },
  };

  it("draws Model settings, What the app added and Variables as sections of label and value, and no folded Optional", () => {
    open(FULL, { ...reader });
    expect(screen.queryByTestId("optional-count")).toBeNull();
    expect(screen.queryByTestId("optional-section")).toBeNull();
    expect(screen.queryByTestId("message-meta")).toBeNull();
    const settings = screen.getByTestId("reader-section-settings");
    expect(within(settings).getByRole("heading", { name: "Model settings" })).toBeTruthy();
    // WD-05: the model is a fact of the window (Facts), not a row of Model settings.
    expect(within(settings).queryByText("Model")).toBeNull();
    expect(within(screen.getByTestId("prompt-facts")).getByText("Model").nextElementSibling?.textContent).toContain("Fable 5.1");
    expect(within(settings).getByText("Effort").nextElementSibling?.textContent).toBe("High");
    expect(within(settings).getByText("Instructions").nextElementSibling?.textContent).toBe("Plain words only");
    const applied = screen.getByTestId("reader-section-applied");
    expect(within(applied).getByText("Sent from").nextElementSibling?.textContent).toBe("A harness · Claude Code");
    expect(within(applied).getByText("Could see").nextElementSibling?.textContent).toBe("Web search, Project files");
    expect(within(applied).getByText("Earlier messages").nextElementSibling?.textContent).toBe("3");
    expect(within(applied).getByText("Connectors").nextElementSibling?.textContent).toBe("Vercel, Linear");
    const variables = screen.getByTestId("reader-section-variables");
    expect(within(variables).getByText("{customer}")).toBeTruthy();
    expect(within(variables).getByText("{shop}")).toBeTruthy();
  });

  it("LC-01: no window says Copy prompt, Output of, Paste in:, What the app added or rounds ·, and the short verbs keep their full names", () => {
    open(FULL, { ...reader });
    const text = screen.getByRole("dialog").textContent ?? "";
    for (const old of ["Copy prompt", "Output of", "Paste in:", "What the app added", "rounds ·", "It could see", "Connectors used"]) expect(text, old).not.toContain(old);
    expect(within(screen.getByTestId("reader-section-applied")).getByRole("heading").textContent).toMatch(/^What (Claude Code|was) added$/);
    expect(screen.getByRole("button", { name: /^Copy the prompt of Step \d/ }).textContent).toBe("Copy");
  });

  it("draws a section only when a field in it is filled", () => {
    open({ context: { web_search: true }, text: "Write a welcome email." }, { ...reader });
    expect(screen.queryByTestId("reader-section-settings")).toBeNull();
    expect(screen.queryByTestId("reader-section-variables")).toBeNull();
    expect(within(screen.getByTestId("reader-section-applied")).getByText("Could see")).toBeTruthy();
  });

  it("draws nothing for a prompt that holds none of it", () => {
    open({ text: "Write a welcome email." }, { ...reader });
    expect(screen.queryByTestId("optional-section")).toBeNull();
    expect(document.querySelector('[data-testid^="reader-section-"]')).toBeNull();
  });

  it("puts focus on the prompt box when it opens", () => {
    open(FULL, { ...reader });
    expect(document.activeElement).toBe(screen.getByTestId("full-prompt-text"));
  });

  it("a titled Response has Expand, which opens the read-only notepad with its title and a count", () => {
    open(FULL, { ...reader });
    const reply = screen.getByTestId("reply-read");
    fireEvent.click(within(reply).getByRole("button", { name: "Open in the notepad" }));
    const pad = screen.getByTestId("notepad");
    expect((within(pad).getByTestId("notepad-title") as HTMLInputElement).value).toBe("What it built");
    expect(within(pad).getByText("9 characters")).toBeTruthy();
    expect(within(pad).getByRole("button", { name: "Copy" })).toBeTruthy();
  });

  it("an untitled Response has no Expand; titled instructions do", () => {
    open({ ...FULL, box_titles: undefined }, { ...reader });
    expect(screen.queryByRole("button", { name: "Open in the notepad" })).toBeNull();
    cleanup();
    open(FULL, { ...reader });
    const row = within(screen.getByTestId("reader-section-settings")).getByText("Instructions").parentElement as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Open in the notepad" }));
    expect((within(screen.getByTestId("notepad")).getByTestId("notepad-title") as HTMLInputElement).value).toBe("Project rules");
  });
});
