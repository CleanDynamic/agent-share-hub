// TR-01 Parts 1 and 2 on the List: a one-line prompt says its text once, the session head counts steps and outputs apart, and the
// session's length is a section of its window, not a line under its head.
import { outputOf } from "@/test/outputOf";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { sessionDetailLines } from "@/lib/build/sessionFacts";
import { sessionReaderSections } from "@/lib/build/sessionReader";

import { BuildList, type BuildListProps } from "./BuildList";
import { SESSION_HEAD_COPY } from "./SessionHead";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function list(over: (base: BuildListProps) => Partial<BuildListProps> = () => ({})) {
  const base = sandboxListProps("bakery");
  render(
    <MemoryRouter>
      <BuildList {...base} {...over(base)} />
    </MemoryRouter>,
  );
  return base;
}

describe("a prompt's card (TR-01 Part 1)", () => {
  it("says a one-line prompt once: as its title, with no notepad box", () => {
    list((base) => ({ steps: base.steps.map((step, at) => (at === 0 ? { ...step, title: "Write the schema from the audit", text: "Write the schema from the audit" } : step)) }));
    const card = screen.getAllByTestId("step-card")[0];
    expect(within(card).getByRole("heading").textContent).toBe("Write the schema from the audit");
    expect(within(card).queryByTestId("key-text")).toBeNull();
    expect(card.textContent?.split("Write the schema from the audit").length).toBe(2);
  });

  it("titles an untitled prompt with its first line and shows the lines after it", () => {
    list((base) => ({ steps: base.steps.map((step, at) => (at === 0 ? { ...step, title: null, text: "Plan the launch\nList the channels.\nPick a date.\nWrite the post." } : step)) }));
    const card = screen.getAllByTestId("step-card")[0];
    expect(within(card).getByRole("heading").textContent).toBe("Plan the launch");
    expect(within(card).getByTestId("prompt-body").textContent).toBe("List the channels.\nPick a date.");
  });
});

describe("the session head (TR-01 Part 2)", () => {
  it("counts steps and outputs apart", () => {
    expect(SESSION_HEAD_COPY.count(3, 7)).toBe("3 steps · 7 outputs");
    expect(SESSION_HEAD_COPY.count(1, 1)).toBe("1 step · 1 output");
    expect(SESSION_HEAD_COPY.count(2)).toBe("2 steps");
  });

  it("draws the outputs in a folded head's count", () => {
    const base = sandboxListProps("bakery");
    const first = [...base.dividers.values()][0].key;
    const firstStep = base.steps[0];
    list(() => ({ onToggleCollapsed: vi.fn(), sessionOps: { onTitle: vi.fn(), onMove: vi.fn(), onRemove: vi.fn() }, collapsed: new Set([first]), steps: base.steps.map((step) => (step.id === firstStep.id ? { ...step, made: [outputOf("o1", "1.1", "a.md").piece, outputOf("o2", "1.2", "b.md").piece] } : step)) }));
    expect(within(screen.getAllByTestId("session-head")[0]).getByTestId("session-count").textContent).toBe("2 steps · 2 outputs");
  });

  it("says the session's length in its window, not under its head", () => {
    const input = { extras: { messages: 8 }, run: {} };
    expect(sessionDetailLines(input, "maker")).toEqual([]);
    expect(sessionReaderSections({ tool: "claude-code", ...input })).toContainEqual({ key: "length", label: "Length", value: "8 messages" });
    expect(sessionReaderSections({ tool: "claude-code", extras: {}, run: { messages: 12, compactions: 1 } }).find((section) => section.key === "length")?.value).toBe("12 messages · 1 compaction");
  });
});
