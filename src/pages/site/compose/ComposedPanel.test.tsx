import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ComposedDraft } from "@/lib/build/composedDraft";

import { COMPOSED_COPY, ComposedPanel, WrittenByTag } from "./ComposedPanel";
import { DetailsPanel, DETAILS_COPY, type DetailsPanelProps } from "./DetailsPanel";

/** Details with nothing selected: the handlers are never called. */
const nothingSelected = (extra: Partial<DetailsPanelProps> = {}) => ({ phone: false, view: null, ...extra }) as DetailsPanelProps;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const NODE = "a0000000-0000-4000-8000-0000000000aa";
const NOW = new Date(2026, 11, 18, 16, 0);

const DRAFT: ComposedDraft = {
  buildId: "b",
  composedBy: "Claude",
  composedAt: new Date(2026, 11, 18, 14, 6).toISOString(),
  revision: 1,
  sources: 5,
  tools: ["Gemini", "Claude", "Cursor"],
  values: { quoted: 31, read_from_file: 9, from_conversation: 0, ai_written: 7, rebuilt: 1, written_from_output: 0 },
  gaps: [{ text: "How the chart in session 4 reached the calculator", nodeId: null }, { text: "<b>not markup</b>", nodeId: null }],
  rebuilt: [{ nodeId: NODE, settled: null }],
  aiWritten: [NODE],
  descriptionWritten: false,
  secrets: [],
  writing: false,
};

describe("MC-06 the composed draft's panel", () => {
  it("shows who composed it and when, values by source, gaps, the rebuilt prompt and the secrets check", () => {
    render(<ComposedPanel draft={DRAFT} now={NOW} stepName={() => "Step 9"} onSettle={vi.fn()} />);
    expect(screen.getByText("Composed by Claude")).toBeTruthy();
    expect(screen.getByText("Today 14:06 · from 5 sources in 3 tools")).toBeTruthy();
    expect(screen.getByText("48 values")).toBeTruthy();
    for (const chip of ["31 quoted", "9 read from files", "7 written by Claude", "1 rebuilt"]) expect(screen.getByText(chip)).toBeTruthy();
    expect(screen.queryByText(/from the conversation/)).toBeNull();
    expect(screen.getByText("2 gaps")).toBeTruthy();
    expect(screen.getByText("Step 9 prompt was rebuilt")).toBeTruthy();
    expect(screen.getByText("0 secrets found")).toBeTruthy();
    expect(screen.getByText(COMPOSED_COPY.secretsWhen)).toBeTruthy();
    /* Post stays where it is: the panel does not repeat it. */
    expect(screen.queryByText("Post")).toBeNull();
  });

  it("shows the tool's text as text, never as markup", () => {
    const { container } = render(<ComposedPanel draft={DRAFT} now={NOW} />);
    expect(screen.getByText("<b>not markup</b>")).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
  });

  it("Keep, marked rebuilt and Remove each hand the builder's choice on", async () => {
    const onSettle = vi.fn(() => Promise.resolve());
    render(<ComposedPanel draft={DRAFT} now={NOW} onSettle={onSettle} />);
    fireEvent.click(screen.getByText(COMPOSED_COPY.keep));
    await waitFor(() => expect(onSettle).toHaveBeenCalledWith(NODE, "kept"));
    fireEvent.click(screen.getByText(COMPOSED_COPY.remove));
    await waitFor(() => expect(onSettle).toHaveBeenCalledWith(NODE, "removed"));
  });

  it("says when a choice did not save", async () => {
    render(<ComposedPanel draft={DRAFT} now={NOW} onSettle={() => Promise.reject(new Error("no"))} />);
    fireEvent.click(screen.getByText(COMPOSED_COPY.keep));
    expect(await screen.findByText(COMPOSED_COPY.settleFailed)).toBeTruthy();
  });

  it("a kept prompt says so; a removed one is not shown", () => {
    const { rerender } = render(<ComposedPanel draft={{ ...DRAFT, rebuilt: [{ nodeId: NODE, settled: "kept" }] }} now={NOW} onSettle={vi.fn()} />);
    expect(screen.getByText(COMPOSED_COPY.kept)).toBeTruthy();
    expect(screen.queryByText(COMPOSED_COPY.keep)).toBeNull();
    rerender(<ComposedPanel draft={{ ...DRAFT, rebuilt: [{ nodeId: NODE, settled: "removed" }] }} now={NOW} onSettle={vi.fn()} />);
    expect(screen.queryByTestId("composed-rebuilt")).toBeNull();
  });

  it("names secrets removed, and an older composing by its date", () => {
    render(<ComposedPanel draft={{ ...DRAFT, secrets: [{ kind: "openai_key", count: 2 }], composedAt: new Date(2026, 10, 24, 9, 5).toISOString(), sources: 0, tools: [] }} now={NOW} />);
    expect(screen.getByText("2 secrets found and removed")).toBeTruthy();
    expect(screen.getByText("24 Nov 09:05 · from the conversation")).toBeTruthy();
  });

  it("every string is sentence case, British, and has no em dash", () => {
    const strings = [
      COMPOSED_COPY.heading("Claude"), COMPOSED_COPY.heading(null), COMPOSED_COPY.when(DRAFT.composedAt, 5, 3, NOW), COMPOSED_COPY.noGaps,
      COMPOSED_COPY.rebuiltTitle("Step 9"), COMPOSED_COPY.rebuiltWhy("Claude"), COMPOSED_COPY.keep, COMPOSED_COPY.remove, COMPOSED_COPY.kept,
      COMPOSED_COPY.removed, COMPOSED_COPY.settleFailed, COMPOSED_COPY.secrets(0), COMPOSED_COPY.secretsWhen, COMPOSED_COPY.writtenBy("Claude"),
    ];
    for (const s of strings) {
      expect(s).not.toMatch(/\u2014/);
      expect(s).not.toMatch(/\bapp\b/i);
      expect(s[0]).toBe(s[0].toUpperCase());
    }
  });
});

describe("MC-06 in Details", () => {
  it("with nothing selected, a composed draft's panel stands where the empty line was", () => {
    render(<DetailsPanel {...nothingSelected({ empty: <ComposedPanel draft={DRAFT} now={NOW} /> })} />);
    expect(screen.getByTestId("composed-panel")).toBeTruthy();
    expect(screen.queryByText(DETAILS_COPY.empty)).toBeNull();
  });

  it("text the tool wrote is tagged with the tool's name", () => {
    render(<WrittenByTag tool="Claude" />);
    expect(screen.getByTestId("written-by").textContent).toBe("Written by Claude");
  });

  it("a draft a person made keeps the empty line", () => {
    render(<DetailsPanel {...nothingSelected()} />);
    expect(screen.getByText(DETAILS_COPY.empty)).toBeTruthy();
  });
});

describe("RE-09 prompts written from the finished project", () => {
  const from = { ...DRAFT, sources: 0, tools: [], rebuilt: [], values: { ...DRAFT.values, quoted: 3, written_from_output: 14 } };
  const prompts = Array.from({ length: 14 }, (_, at) => ({ id: `n${at}`, name: `Step ${at + 1}` }));

  it("one line for them all, which opens a button for each and asks nothing", () => {
    const onShow = vi.fn();
    render(<ComposedPanel draft={from} now={NOW} fromOutput={prompts} onShow={onShow} />);
    expect(screen.getByText("Today 14:06 · from the finished project")).toBeTruthy();
    expect(screen.getByText("14 written from the output")).toBeTruthy();
    const line = screen.getByRole("button", { name: "14 prompts written by Claude from the output" });
    expect(screen.queryByText("Step 1")).toBeNull();
    expect(screen.queryByText(COMPOSED_COPY.keep)).toBeNull();
    fireEvent.click(line);
    fireEvent.click(screen.getByRole("button", { name: "Step 3" }));
    expect(onShow).toHaveBeenCalledWith("n2");
  });

  it("a rebuilt prompt beside them keeps its card, and with none there is no line", () => {
    render(<ComposedPanel draft={{ ...from, rebuilt: DRAFT.rebuilt }} now={NOW} onSettle={vi.fn()} />);
    expect(screen.getByText(COMPOSED_COPY.keep)).toBeTruthy();
    expect(screen.queryByTestId("composed-from-output")).toBeNull();
  });
});

describe("RE-06 a draft still being written", () => {
  it("says who is writing it and hands over in one press", async () => {
    const onTakeOver = vi.fn(() => Promise.resolve());
    render(<ComposedPanel draft={{ ...DRAFT, writing: true }} now={NOW} onTakeOver={onTakeOver} />);
    expect(screen.getByText("Claude is still writing this")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: COMPOSED_COPY.takeOver }));
    await waitFor(() => expect(onTakeOver).toHaveBeenCalledTimes(1));
  });

  it("says when taking over failed, and shows nothing once it is done", async () => {
    const { rerender } = render(<ComposedPanel draft={{ ...DRAFT, writing: true }} now={NOW} onTakeOver={() => Promise.reject(new Error("no"))} />);
    fireEvent.click(screen.getByRole("button", { name: COMPOSED_COPY.takeOver }));
    expect(await screen.findByText(COMPOSED_COPY.takeOverFailed)).toBeTruthy();
    rerender(<ComposedPanel draft={DRAFT} now={NOW} />);
    expect(screen.queryByTestId("composed-writing")).toBeNull();
  });
});
